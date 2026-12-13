import {defineConfig} from 'vite';
import {fileURLToPath} from 'node:url';
export default defineConfig({build:{rollupOptions:{input:{game:fileURLToPath(new URL('./index.html',import.meta.url)),characterStudio:fileURLToPath(new URL('./character-studio.html',import.meta.url))}}}});
