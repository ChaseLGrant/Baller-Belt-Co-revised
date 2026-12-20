/* Renders theme/sections/baller-belt-studio.liquid with a mock product (liquidjs). Usage: node tests/render-theme-section.js ready|notready */
const {Liquid}=require(process.env.LIQUIDJS||'liquidjs');const fs=require('fs');
const T=require('path').join(__dirname,'..','theme');
const e=new Liquid({root:[T+'/sections',T+'/snippets'],extname:'.liquid',jsTruthy:false});
for(const t of ['schema','style','javascript']) e.registerTag(t,{parse(tk,rem){this.tpls=[];const s=this.liquid.parser.parseStream(rem);s.on('tag:end'+t,()=>s.stop()).on('template',x=>this.tpls.push(x)).on('end',()=>{throw Error('no end')});s.start()},*render(ctx,em){if(t!=='schema'){em.write('<style>');yield this.liquid.renderer.renderTemplates(this.tpls,ctx,em);em.write('</style>')}}});
e.registerFilter('asset_url',v=>'/assets/'+v);
e.registerFilter('stylesheet_tag',v=>`<link rel="stylesheet" href="${v}">`);
e.registerFilter('image_url',v=>v);e.registerFilter('image_tag',v=>`<img src="${v}">`);
e.registerFilter('money',v=>'$'+(v/100).toFixed(2));e.registerFilter('t',v=>v);
e.registerFilter('json',v=>JSON.stringify(v===undefined?null:v));
e.registerFilter('handleize',v=>String(v).toLowerCase().replace(/[^a-z0-9]+/g,'-'));
const src=fs.readFileSync(T+'/sections/baller-belt-studio.liquid','utf8');
const schema=JSON.parse(src.match(/{%\s*schema\s*%}([\s\S]*?){%\s*endschema\s*%}/)[1]);
const tpl=JSON.parse(fs.readFileSync(T+'/templates/product.belt-studio.json','utf8').replace(/^\/\*[\s\S]*?\*\//,''));
const sec=tpl.sections.studio;
const mode=process.argv[2]||'ready';
const sizes=['26','28','30','32','34','36'];const variants=[];let id=1000;
if(mode!=='notready') for(const s of sizes) for(let n=0;n<=6;n++) variants.push({id:id++,options:[s,String(n)],price:4500+500*n,available:s!=='36'});
const product={id:77,url:'/products/custom-belt',options_with_values: mode!=='notready'?[{name:'Size',values:sizes},{name:'Embroidery',values:['0','1','2','3','4','5','6']}]:[{name:'Title',values:['Default']}],variants: mode!=='notready'?variants:[{id:1,options:['Default'],price:4500,available:true}]};
const settings=Object.assign({},sec.settings,mode==='limited'?{disabled_spots:'backLeft,backRight,opposite'}:{},{color_scheme:{id:'scheme-1'},thread_codes:String(sec.settings.thread_palette||'').split(/\n/).map((l,i)=>l.split('|')[0].trim()).filter(Boolean).map((n,i)=>n+'|T'+String.fromCharCode(65+i%26)+'-0'+(i%10)).join('\n')});
const blocks=sec.block_order.map((k,i)=>({id:k,type:sec.blocks[k].type,settings:sec.blocks[k].settings,shopify_attributes:''}));
e.parseAndRender(src,{section:{id:'studio',settings,blocks},product,cart:{currency:{iso_code:'USD'}},request:{page_type:'product'}}).then(html=>{
 fs.writeFileSync(T+'/../tests/out/theme-'+mode+'.html',`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>:root{--background:255 255 255;--text-font-family:Arial,sans-serif;--heading-font-family:Arial Black,sans-serif}</style><script>window.Shopify={routes:{root:'/'}}</script><script src="/mockcart.js"></script></head><body><div id="shopify-section-studio" class="shopify-section">${html}</div></body></html>`);
 console.log('rendered',mode,html.length);
}).catch(x=>{console.error(x);process.exit(1)});
