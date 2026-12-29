import {readFileSync, readdirSync, lstatSync} from 'node:fs'
import {join} from 'node:path'
import MarkdownIt from 'markdown-it'

const md = new MarkdownIt({html: false, linkify: false})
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
  return {about,posts,projects}
}
const link=(url,label)=>'<a href="'+url+'">'+escapeText(label)+'</a>'
export function readingPages({posts,about}) {
  const result = []
  if (posts.length) {
    const list=posts.map(p=>'<li><time datetime="'+p.date+'">'+p.date.replaceAll('-','.')+'</time>'+link(p.url,p.title)+'</li>').join('\n')
    result.push({url:'/blog/',title:'文章',side:'life',body:'<h1>文章</h1><ol class="archive">'+list+'</ol>'})
  }
  for (const p of posts) {
    const body='<time datetime="'+p.date+'">'+p.date.replaceAll('-','.')+'</time><h1>'+escapeText(p.title)+'</h1>'+p.html+'<footer>'+link('/blog/','全部文章')+'</footer>'
    result.push({...p,side:'life',body})
  }
  if (about) {
    const refs=[link('https://idle-cloud.github.io/','学术主页'),link('https://idle-cloud.github.io/publications/','论文'),link('https://idle-cloud.github.io/cv/','CV'),link('https://github.com/IDLE-Cloud','GitHub')]
    result.push({url:'/about/',title:about.title,side:'research',body:'<h1>'+escapeText(about.title)+'</h1>'+about.html+'<footer>'+refs.join(' ')+'</footer>'})
  }
  return result
}
