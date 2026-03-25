# AICAMPRO

## Dev

```bash
npm install
npm run dev
```

## Build

```bash
npm run typecheck
npm run build
```

### Windows note (Rollup native binding)

Если на Windows `npm run build` падает с ошибкой вида `Cannot find module @rollup/rollup-win32-x64-msvc`, выполните:

```bash
npm i -D --no-save @rollup/rollup-win32-x64-msvc
```

## IP camera

В режиме **IP камера** сейчас поддержан **только HLS URL** (`.m3u8`).

