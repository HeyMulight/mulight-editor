require('esbuild').buildSync({entryPoints:['src/panel.jsx'],outfile:'panel.js',bundle:true,minify:true,define:{'process.env.NODE_ENV':'"production"'},legalComments:'eof',target:'chrome109'})
require('esbuild').buildSync({entryPoints:['src/overlay.jsx'],outfile:'overlay.js',bundle:true,minify:true,define:{'process.env.NODE_ENV':'"production"'},legalComments:'eof',target:'chrome109'})
