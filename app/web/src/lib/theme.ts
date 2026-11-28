import { createContext, useContext } from 'react'

/** True inside a workspace (always dark). Charts and the map read it to pick their dark palette. */
export const DarkContext = createContext(false)
export const useDark = () => useContext(DarkContext)
