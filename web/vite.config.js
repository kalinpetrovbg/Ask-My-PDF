import { defineConfig } from 'vite';
import { viteStaticCopy } from 'vite-plugin-static-copy';
export default defineConfig({base:'./',plugins:[viteStaticCopy({targets:[
  {src:'node_modules/pdfjs-dist/cmaps',dest:'.'},
  {src:'node_modules/pdfjs-dist/standard_fonts',dest:'.'}
]})],worker:{format:'es'},build:{target:'es2022'}});
