import {readFileSync,mkdirSync,writeFileSync,rmSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {readContent,readingPages,scriptData} from './content.mjs'

const root=dirname(fileURLToPath(import.meta.url))
const read=file=>readFileSync(join(root,file),'utf8')
const face=(family,style,weight,font,type='woff2')=>{
  const data=readFileSync(join(root,'fonts',font)).toString('base64')
  return '@font-face{font-family:'+family+';font-weight:'+weight+';font-style:'+style+';src:url(data:font/'+type+';base64,'+data+') format("'+(type==='ttf'?'truetype':type)+'");font-display:swap}\n'
}
const fonts=face('IdleSerif','normal','400','Roman.woff2')+
  face('IdleSerif','italic','400','Garamond.woff2')+face('Song','normal','400 600','Song.ttf','ttf')
const license=['Garamond','Song'].map(f=>'\n<!--\n'+read('fonts/'+f+'.txt').replaceAll('--','—')+'\n-->\n').join('')
const modules=['core','mist','surface','current','audio','ui','life','reading','along','wake','terrain','fold','mountain','projects','byline','river','scripture','main']
const raw=modules.map(name=>read('src/'+name+'.js')).join('\n')
// Only metadata and the small, always-available profile travel with the lake.
// Fingerprinting makes an open tab's reading cache safe across deployments.
export function indexPages(content,outputs=new Map()){
  return readingPages(content).map(page=>{
    if(page.url==='/about/')return page
    const {body,...rest}=page
    const asset='/read/'+createHash('sha256').update(body).digest('hex').slice(0,24)+'.json'
    outputs.set(asset.slice(1),JSON.stringify({body}))
    return {...rest,asset}
  })
}
export function renderSite(content) {
  const outputs=new Map()
  const pages=indexPages(content,outputs)
  const layout=read('src/index.html').replace('/*STYLE*/',()=>fonts+read('src/style.css'))
  const program=raw.replace('/*WORK*/[]',()=>scriptData(content.projects))
    .replace('/*READINGS*/[]',()=>scriptData(pages))
  let html=layout.replace('/*CODE*/',()=>program)
    .replace('</title>',()=>'</title>\n<link rel="canonical" href="https://idlecloud.me/">')
  if(!content.about)html=html.replace(/    <a id="profile"[\s\S]*?<\/a>\n/,'')
  outputs.set('index.html',html+license)
  // Deep links are routes to the same document. Never copy the scene into each post.
  if(pages.length){
    const rules=[...pages,...content.projects].flatMap(({url})=>[url.slice(0,-1)+' '+url+' 301',url+' / 200'])
    outputs.set('_redirects',rules.join('\n')+'\n')
  }
  return outputs
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const content=readContent(join(root,'content'))
  const output=renderSite(content)
  const out=join(root,'dist')
  rmSync(out,{recursive:true,force:true})
  for(const [name,html] of output){
    const path=join(out,name)
    mkdirSync(dirname(path),{recursive:true})
    writeFileSync(path,html)
  }
  console.log('Idle ·',content.posts.length,'posts ·','one shared scene')
}
