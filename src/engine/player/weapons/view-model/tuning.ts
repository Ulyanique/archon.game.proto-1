// Посадка оружия в кадре. Вынесено в объект, чтобы стенд (tools/vm-tune.mjs) мог
// подобрать значения вживую, а не подбирать их «на глаз» правкой кода.
// Значения подобраны стендом tools/vm-tune.mjs по экранной проекции модели.
export const VM_TUNE = {
  fov: 54,
  hip: [0.19, -0.13, -0.5] as [number, number, number],
  aim: [0.02, -0.085, -0.4] as [number, number, number],
  scale: 0.55,
  rot: [0.02, 0.18, 0.02] as [number, number, number],
}
