import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import {fileURLToPath} from 'node:url';
export default defineConfig({root:fileURLToPath(new URL('.',import.meta.url)),base:'/weekly-outlet-routes/',plugins:[react(),tailwindcss()],build:{outDir:'../route-dist',emptyOutDir:true}});
