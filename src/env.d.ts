/// <reference types="vite/client" />

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<{}, {}, any>
  export default component
}

declare module '@element-plus/icons-vue' {
  import type { Component } from 'vue'
  export const Grid: Component
  export const Monitor: Component
  export const Coin: Component
  export const Key: Component
  export const Setting: Component
  export const VideoPlay: Component
  export const Search: Component
}
