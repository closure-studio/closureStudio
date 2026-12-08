import { BATTLE_TASK_MODE, type BattleTask } from "@/shared/types/battle";
import { ADOPTION_CAPABILITY } from "@/shared/types/battleRecord";

export const prepareBattleTasksPatch = (config: {
  battle_tasks: BattleTask[];
  battle_tasks_revision?: string;
  battle_tasks_capability?: string;
}): { battle_tasks?: BattleTask[]; battle_tasks_revision?: string } =>
  config.battle_tasks_capability === ADOPTION_CAPABILITY &&
  /^[a-f0-9]{64}$/.test(config.battle_tasks_revision ?? "")
    ? { battle_tasks: prepareBattleTasksForSubmit(config.battle_tasks), battle_tasks_revision: config.battle_tasks_revision }
    : {};

export const cloneBattleTasks = (tasks?: BattleTask[] | null): BattleTask[] =>
  (tasks ?? []).map((task) => ({ ...task }));

export const getLoopBattleTasks = (tasks: BattleTask[]) =>
  tasks.filter((task) => task.mode === BATTLE_TASK_MODE.LOOP);

export const addLoopBattleTask = (tasks: BattleTask[], stageId: string) => {
  const alreadyExists = tasks.some(
    (task) => task.mode === BATTLE_TASK_MODE.LOOP && task.stage_id === stageId
  );
  if (alreadyExists) return tasks;

  return [{ stage_id: stageId, mode: BATTLE_TASK_MODE.LOOP }, ...tasks];
};

export const removeLoopBattleTask = (tasks: BattleTask[], stageId: string) =>
  tasks.filter(
    (task) => task.mode !== BATTLE_TASK_MODE.LOOP || task.stage_id !== stageId
  );

export const prepareBattleTasksForSubmit = (tasks: BattleTask[]): BattleTask[] =>
  tasks.map((task) => {
    if (task.mode === BATTLE_TASK_MODE.LOOP) {
      return { stage_id: task.stage_id, mode: task.mode };
    }
    return { ...task };
  });
