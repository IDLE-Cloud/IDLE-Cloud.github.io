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
  const path=join(dir,'papers.json')
  const papers=existsSync(path)?JSON.parse(file(path)):[]
  if(!Array.isArray(papers)||papers.some(p=>!['name','venue','title','authors','url'].every(k=>typeof p[k]==='string'&&p[k].trim())||
    !p.url.startsWith('https://')||(p.code!=null&&!p.code.startsWith('https://'))))throw new Error('Invalid paper')
  const publicationNames=new Set(papers.map(p=>p.name))
  if(publicationNames.size!==papers.length)throw new Error('Duplicate paper')
  if(!Array.isArray(projects))throw new Error('Expected an array of projects')
  const names=new Set(),paths=new Set(),mentioned=new Map()
  for(const post of posts)for(const [,slug] of post.html.matchAll(/href="\/projects\/([a-z0-9-]+)\/?(?:#[^"]*)?"/g)){
    if(!mentioned.has(slug))mentioned.set(slug,[])
    mentioned.get(slug).push(post.slug)
  }
  const postOrder=new Map(posts.map((post,i)=>[post.slug,i]))
  for(const p of projects){
    if(typeof p.name!=='string'||!/^[\w.-]+$/.test(p.name)||/^\.+$/.test(p.name)||
       typeof p.purpose!=='string'||!p.purpose.trim()||!validDay(p.updated)||
       (p.created!=null&&(!validDay(p.created)||p.created>p.updated))||
       (p.tag!=null&&typeof p.tag!=='string')||(p.featured!=null&&typeof p.featured!=='boolean'))
      throw new Error('Invalid project record')
    p.slug??=p.name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')
    if(typeof p.slug!=='string'||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p.slug))throw new Error('Invalid project slug')
    if(paths.has(p.slug)||names.has(p.name.toLowerCase()))throw new Error('Duplicate project')
    paths.add(p.slug);names.add(p.name.toLowerCase())
    p.url='/projects/'+p.slug+'/'
    p.papers??=publicationNames.has(p.name)?[p.name]:[]
    p.posts??=[]
    if(!Array.isArray(p.papers)||!Array.isArray(p.posts))throw new Error('Expected arrays of references')
    for(const name of p.papers)if(!publicationNames.has(name))throw new Error('Unknown paper: '+name)
    p.papers=[...new Set(p.papers)]
    const refs=new Set(p.posts)
    if(p.post!=null)refs.add(p.post)
    for(const slug of refs)if(!slugs.has(slug))throw new Error('Unknown article: '+slug)
    // A real Markdown reference is sufficient. Never guess from keywords.
    for(const slug of mentioned.get(p.slug)||[])refs.add(slug)
    p.posts=[...refs].sort((a,b)=>postOrder.get(a)-postOrder.get(b))
    delete p.post
  }
  projects.sort((a,b)=>b.updated.localeCompare(a.updated)||a.slug.localeCompare(b.slug))
  const pinned=projects.filter(p=>p.featured===true)
  if(pinned.length>4)throw new Error('At most four featured projects fit on the water')
  const picks=new Set([...pinned,...projects.filter(p=>p.featured==null)].slice(0,4))
  for(const p of projects)p.featured=picks.has(p)
  return {about,posts,projects,papers}
}
const link=(url,label)=>'<a href="'+escapeText(url)+'">'+escapeText(label)+'</a>'
const heading=title=>'<h1 id="readingTitle">'+escapeText(title)+'</h1>'
const source=(url,label)=>'<a href="'+escapeText(url)+'" target="_blank" rel="noopener noreferrer">'+label+'</a>'
function publications(papers,projects){
  if(!papers.length)return ''
  const entries=papers.map(p=>
    '<details data-paper="'+escapeText(p.name)+'"><summary><span>'+escapeText(p.name)+'</span><small>'+
    escapeText(p.venue)+'</small></summary><div lang="en"><p>'+escapeText(p.title)+'</p><p>'+
    escapeText(p.authors)+'</p></div><footer>'+source(p.url,'论文原文')+(p.code?source(p.code,'代码'):'')+
    projects.filter(q=>q.papers.includes(p.name)).map(q=>link(q.url,q.name)).join('')+'</footer></details>').join('')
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
function datedList(rows){
  return '<ol class="archive">'+rows.map(({date,url,title,extra=''})=>
    '<li><time datetime="'+date+'">'+date.replaceAll('-','.')+'</time><div>'+link(url,title)+extra+'</div></li>').join('')+'</ol>'
}
export function readingPages({posts,about,papers=[],projects=[]}) {
  const result = []
  if (about) {
    const bio='<div class="bio">'+heading(about.title)+about.html+'</div>'
    result.push({url:'/about/',title:about.title,side:'research',papers:papers.map(p=>p.name),portrait:portrait(about,papers),body:bio+publications(papers,projects)})
  }
  const bySlug=new Map(posts.map(post=>[post.slug,post]))
  if(projects.length){
    const list=projects.map(p=>{
      const refs=about?p.papers.map(name=>papers.find(a=>a.name===name)).filter(Boolean)
        .map(a=>link('/about/#paper-'+encodeURIComponent(a.name),a.venue)):[]
      for(const slug of p.posts){
        const article=bySlug.get(slug)
        if(article)refs.push(link(article.url,article.title))
      }
      const extra='<small>'+escapeText(p.purpose)+'</small>'+refs.map(ref=>'<small>'+ref+'</small>').join('')
      return {title:p.name,url:p.url,date:p.updated,extra}
    })
    result.push({url:'/projects/',title:'项目',side:'research',body:heading('项目')+datedList(list)})
  }
  if(posts.length)result.push({url:'/blog/',title:'文章',side:'life',body:heading('文章')+datedList(posts)})
  const inbound=new Map(),projectRefs=new Map()
  for(const project of projects)for(const slug of project.posts){
    if(!projectRefs.has(slug))projectRefs.set(slug,[])
    projectRefs.get(slug).push(project)
  }
  for(const post of posts){
    for(const [,slug] of post.html.matchAll(/href="\/blog\/([a-z0-9-]+)\/(?:#[^"]*)?"/g)){
      if(slug===post.slug||!bySlug.has(slug))continue
      if(!inbound.has(slug))inbound.set(slug,new Set())
      inbound.get(slug).add(post)
    }
  }
  for (const p of posts) {
    const related=projectRefs.get(p.slug)||[]
    const links=[...related,...(inbound.get(p.slug)||[])].map(q=>link(q.url,q.name||q.title))
    links.push(link('/blog/','全部文章'))
    const body='<time datetime="'+p.date+'">'+p.date.replaceAll('-','.')+'</time>'+heading(p.title)+p.html+'<footer>'+links.join('')+'</footer>'
    result.push({title:p.title,slug:p.slug,date:p.date,url:p.url,side:'life',body})
  }
  return result
}
