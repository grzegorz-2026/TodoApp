ALTER TABLE public.tasks
ADD COLUMN sort_order bigint NOT NULL
DEFAULT ((extract(epoch FROM clock_timestamp()) * 1000000)::bigint);

WITH ranked_tasks AS (
	SELECT
		id,
		row_number() OVER (
			PARTITION BY user_id, completed
			ORDER BY created_at, id
		) AS position
	FROM public.tasks
)
UPDATE public.tasks AS task
SET sort_order = ranked_tasks.position
FROM ranked_tasks
WHERE task.id = ranked_tasks.id;

CREATE OR REPLACE FUNCTION public.reorder_tasks(p_task_ids text[])
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
	current_user_id uuid := auth.uid();
	target_completed boolean;
	expected_count bigint;
	requested_count bigint;
BEGIN
	IF current_user_id IS NULL THEN
		RAISE EXCEPTION 'Authentication is required'
			USING ERRCODE = '42501';
	END IF;

	IF p_task_ids IS NULL OR cardinality(p_task_ids) = 0 THEN
		RAISE EXCEPTION 'At least one task ID is required';
	END IF;

	SELECT task.completed
	INTO target_completed
	FROM public.tasks AS task
	WHERE task.id::text = p_task_ids[1]
		AND task.user_id = current_user_id
	FOR UPDATE;

	IF NOT FOUND THEN
		RAISE EXCEPTION 'Task not found or access denied'
			USING ERRCODE = '42501';
	END IF;

	PERFORM task.id
	FROM public.tasks AS task
	WHERE task.user_id = current_user_id
		AND task.completed = target_completed
	ORDER BY task.sort_order, task.created_at, task.id
	FOR UPDATE;

	SELECT count(*)
	INTO expected_count
	FROM public.tasks AS task
	WHERE task.user_id = current_user_id
		AND task.completed = target_completed;

	SELECT count(DISTINCT requested.task_id)
	INTO requested_count
	FROM unnest(p_task_ids) AS requested(task_id);

	IF requested_count <> expected_count
		OR cardinality(p_task_ids) <> expected_count THEN
		RAISE EXCEPTION 'The reorder request must include every task in the group';
	END IF;

	IF EXISTS (
		SELECT 1
		FROM unnest(p_task_ids) AS requested(task_id)
		LEFT JOIN public.tasks AS task
			ON task.id::text = requested.task_id
			AND task.user_id = current_user_id
		WHERE task.id IS NULL
			OR task.completed IS DISTINCT FROM target_completed
	) THEN
		RAISE EXCEPTION 'The reorder request contains an invalid task';
	END IF;

	UPDATE public.tasks AS task
	SET sort_order = (requested.position - 1)::bigint
	FROM unnest(p_task_ids) WITH ORDINALITY AS requested(task_id, position)
	WHERE task.id::text = requested.task_id
		AND task.user_id = current_user_id
		AND task.completed = target_completed;
END;
$function$;

REVOKE ALL ON FUNCTION public.reorder_tasks(text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.reorder_tasks(text[]) TO authenticated;
