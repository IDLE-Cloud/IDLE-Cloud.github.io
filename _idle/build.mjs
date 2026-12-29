import {readFileSync,mkdirSync,writeFileSync,rmSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {readContent,readingPages,escapeText,scriptData} from './content.mjs'

const root=dirname(fileURLToPath(import.meta.url))
const read=file=>readFileSync(join(root,file),'utf8')
const face=(family,style,weight,font,type='woff2')=>{
  const data=readFileSync(join(root,'fonts',font)).toString('base64')
  return '@font-face{font-family:'+family+';font-weight:'+weight+';font-style:'+style+';src:url(data:font/'+type+';base64,'+data+') format("'+(type==='ttf'?'truetype':type)+'");font-display:swap}\n'
}
const fonts=face('IdleSerif','normal','400','Roman.woff2')+
  face('IdleSerif','italic','400','Garamond.woff2')+face('Song','normal','400 600','Song.ttf','ttf')
const license=['Garamond','Song'].map(f=>'\n<!--\n'+read('fonts/'+f+'.txt').replaceAll('--','—')+'\n-->\n').join('')
const modules=['core','mist','surface','current','audio','ui','life','reading','along','wake','terrain','fold','mountain','main']
const raw=modules.map(name=>read('src/'+name+'.js')).join('\n')
export function renderSite(content) {
  const pages=readingPages(content)
  const newest=pages.filter(p=>p.slug).slice(0,4).map(({title,body,url})=>({title,body,url}))
  const layout=read('src/index.html').replace('/*STYLE*/',()=>fonts+read('src/style.css'))
  const program=raw.replace('/*WORK*/[]',()=>scriptData(content.projects))
  function shell(current) {
    const script=program.replace('/*LIFE*/[]',()=>scriptData(current?[]:newest))
    const url=current?.url ?? '/'
    let html=layout.replace('/*CODE*/',()=>script)
      .replace('</title>',()=>'</title>\n<link rel="canonical" href="https://idlecloud.me'+url+'">')
    if(content.about) html=html.replace('aria-label="学术主页" href="https://idle-cloud.github.io/" target="_blank" rel="noopener"','aria-label="个人介绍" href="/about/"')
    if(current) {
      html=html.replace('<html lang="zh-CN">','<html lang="zh-CN" data-reader="'+current.side+'">')
        .replace('<title>Idle</title>',()=>'<title>'+escapeText(current.title)+' · Idle</title>')
        .replace('<div id="reading" hidden>','<div id="reading">')
        .replace('<article id="notes" hidden','<article id="notes"')
        .replace('<div id="leaf"></div>',()=>'<div id="leaf">'+current.body+'</div>')
    }
    return html+license
  }
  const outputs=new Map([['index.html',shell(null)]])
  for(const page of pages) outputs.set(page.url.slice(1)+'index.html',shell(page))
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
  console.log('Idle ·',content.posts.length,'posts ·',output.size,'pages')
}
