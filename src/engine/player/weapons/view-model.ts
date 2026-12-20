// Совместимый фасад: состояние и VM_TUNE остаются единственными live-объектами.
export { ensureVM } from './view-model/ensure'
export { initViewModel } from './view-model/initialize'
export { flashMuzzle, flashT, vm, vmPos, vmRoot } from './view-model/state'
export { VM_TUNE } from './view-model/tuning'
export { updateViewModel } from './view-model/update'
