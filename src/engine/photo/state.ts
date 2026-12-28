import { create } from 'zustand'

export interface PhotoState {
  on: boolean
  /** Угол обзора, градусы. */
  fov: number
  /** Наклон кадра, градусы. */
  roll: number
  /** Сила размытия, 0–1. Ноль — резко всё. */
  blur: number
  /** До чего наводить резкость, метры. */
  focus: number
  /** Панель спрятана: на экране только кадр. */
  clean: boolean
}
export const PHOTO_START: PhotoState = { on: false, fov: 60, roll: 0, blur: 0, focus: 6, clean: false }
export const usePhoto = create<PhotoState>(() => ({ ...PHOTO_START }))
export const photo = () => usePhoto.getState()
