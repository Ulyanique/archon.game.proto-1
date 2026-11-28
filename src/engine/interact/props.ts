// Совместимый фасад. Props, owners и взаимодействия остаются в общем X.
export { spawnProp } from './prop-parts/factory'
export { registerPickup, spawnDrop } from './prop-parts/pickup'
export { removeProp } from './prop-parts/removal'
export { renderProps, stepPropLogic, syncProps } from './prop-parts/simulation'
