import {existsSync,readFileSync, readdirSync, lstatSync} from 'node:fs'
import {join} from 'node:path'
import MarkdownIt from 'markdown-it'

const md = new MarkdownIt({html: false, linkify: false})
// A published paper or repository is deliberately external. Reading never leaves the lake.
md.renderer.rules.link_open=(tokens,i,options,env,renderer)=>{
  const a=tokens[i]
  const href=a.attrGet('href')
  if(href.startsWith('https://idlecloud.me/')){
    a.attrSet('href',href.slice('https://idlecloud.me'.length))
  }else if(/^https?:\/\//i.test(href)){
    a.attrSet('target','_blank')
    a.attrSet('rel','noopener noreferrer')
  }
  return renderer.renderToken(tokens,i,options)
}
export const escapeText = md.utils.escapeHtml
export const scriptData = data => JSON.stringify(data).replaceAll('<', '\\u003c')
const file = path => {
  if (!lstatSync(path).isFile()) throw new Error('Expected a regular file: '+path)
  return readFileSync(path, 'utf8').trim()
}
function readPage(path) {
  const text = file(path)
  if (!text) return null
  const match = /^#\s+([^\r\n]+)\r?\n([\s\S]+)$/.exec(text)
  if (!match || !match[2].trim()) throw new Error(path+' needs a # title and a body')
  return {title:match[1].trim(), html:md.render(match[2].trim())}
}
const validDay = day => {
  const d = new Date(day+'T00:00:00Z')
  return /^\d{4}-\d\d-\d\d$/.test(day) && !isNaN(d) && d.toISOString().startsWith(day)
}
export function readContent(dir) {
  const about = readPage(join(dir,'about.md'))
  const posts = []
  const slugs = new Set()
  const postDir=join(dir,'posts')
  if(!lstatSync(postDir).isDirectory()) throw new Error('Invalid posts directory')
  for (const name of readdirSync(postDir).sort()) {
    if (name.startsWith('_') || name.startsWith('.') || !name.endsWith('.md')) continue
    const m = /^(\d{4}-\d\d-\d\d)-([a-z0-9]+(?:-[a-z0-9]+)*)\.md$/.exec(name)
    if (!m || !validDay(m[1])) throw new Error('Use YYYY-MM-DD-slug.md: '+name)
    const [,date,slug]=m
    if (slugs.has(slug)) throw new Error('Duplicate blog URL: '+slug)
    slugs.add(slug)
    const entry=readPage(join(postDir,name))
    if (!entry) throw new Error('Empty article: '+name)
    posts.push({...entry,slug,date,url:'/blog/'+slug+'/'})
  }
  posts.reverse()
  const projects=JSON.parse(file(join(dir,'projects.json')))
  if (!Array.isArray(projects) || projects.length!==4) throw new Error('Choose four featured projects')
  for (const p of projects) {
    if (!/^[\w.-]+$/.test(p.name) || !p.name || ['.','..'].includes(p.name) ||
        typeof p.purpose!=='string' || !validDay(p.updated)) throw new Error('Invalid project record')
    if (p.post!=null && !slugs.has(p.post)) throw new Error('Unknown article: '+p.post)
  }
  if (new Set(projects.map(p=>p.name)).size!==projects.length) throw new Error('Duplicate project')
  projects.sort((a,b)=>b.updated.localeCompare(a.updated))
  const path=join(dir,'papers.json')
  const papers=existsSync(path)?JSON.parse(file(path)):[]
  if(!Array.isArray(papers)||papers.some(p=>!['name','venue','title','authors','url'].every(k=>typeof p[k]==='string'&&p[k].trim())||
    !p.url.startsWith('https://')||(p.code!=null&&!p.code.startsWith('https://'))))throw new Error('Invalid paper')
  return {about,posts,projects,papers}
}
const link=(url,label)=>'<a href="'+escapeText(url)+'">'+escapeText(label)+'</a>'
const heading=title=>'<h1 id="readingTitle">'+escapeText(title)+'</h1>'
const source=(url,label)=>'<a href="'+escapeText(url)+'" target="_blank" rel="noopener noreferrer">'+label+'</a>'
function publications(papers){
  if(!papers.length)return ''
  const entries=papers.map(p=>
    '<details data-paper="'+escapeText(p.name)+'"><summary><span>'+escapeText(p.name)+'</span><small>'+
    escapeText(p.venue)+'</small></summary><div lang="en"><p>'+escapeText(p.title)+'</p><p>'+
    escapeText(p.authors)+'</p></div><footer>'+source(p.url,'论文原文')+(p.code?source(p.code,'代码'):'')+
    '</footer></details>').join('')
  return '<section class="papers" aria-label="论文"><h2>论文</h2>'+entries+'</section>'
}
// Keep the short mountain reading tied to the published profile. Only the
// opening italic signature and ordinary paragraphs belong in this view.
function portrait(about,papers){
  const paragraphs=[...about.html.matchAll(/<p>([\s\S]*?)<\/p>/g)].map(m=>m[1])
  const byline=paragraphs[0]?.match(/^<em>([^<>]+)<\/em>$/)
  if(byline)paragraphs.shift()
  const author=byline?md.utils.unescapeAll(byline[1]):''
  const works=papers.map(p=>{
    const name=author||about.title
    const i=p.authors.indexOf(name)
    const title=p.title.startsWith(p.name+': ')?p.title.slice(p.name.length+2):p.title
    const links=source(p.url,'论文原文')+(p.code?source(p.code,'代码'):'')
    return {name:p.name,venue:p.venue,author:i<0?'':name,
      before:i<0?p.authors:p.authors.slice(0,i),after:i<0?'':p.authors.slice(i+name.length),
      lines:['<p lang="en">'+escapeText(title)+'</p>','<footer>'+links+'</footer>']}
  })
  return {author,works,lines:paragraphs.map(p=>'<p>'+p+'</p>')}
}
export function readingPages({posts,about,papers=[]}) {
  const result = []
  if (about) {
    const bio='<div class="bio">'+heading(about.title)+about.html+'</div>'
    result.push({url:'/about/',title:about.title,side:'research',papers:papers.map(p=>p.name),portrait:portrait(about,papers),body:bio+publications(papers)})
  }
  if (posts.length) {
    const list=posts.map(p=>'<li><time datetime="'+p.date+'">'+p.date.replaceAll('-','.')+'</time>'+link(p.url,p.title)+'</li>').join('')
    result.push({url:'/blog/',title:'文章',side:'life',body:heading('文章')+'<ol class="archive">'+list+'</ol>'})
  }
  for (const p of posts) {
    const body='<time datetime="'+p.date+'">'+p.date.replaceAll('-','.')+'</time>'+heading(p.title)+p.html+'<footer>'+link('/blog/','全部文章')+'</footer>'
    result.push({title:p.title,slug:p.slug,url:p.url,side:'life',body})
  }
  return result
}
