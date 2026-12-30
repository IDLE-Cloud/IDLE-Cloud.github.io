import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,writeFileSync,mkdirSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {readContent} from './content.mjs'
import {renderSite} from './build.mjs'

function bodyOf(site,row){
  return row.body??JSON.parse(site.get(row.asset.slice(1))).body
}
function fixture(t) {
  const dir=mkdtempSync(join(tmpdir(),'idle-content-'))
  t.after(()=>rmSync(dir,{force:true,recursive:true}))
  mkdirSync(join(dir,'posts'))
  const put=(name,text)=>writeFileSync(join(dir,name),text)
  const projects=Array.from({length:4},(_,i)=>({name:'demo-'+i,purpose:'Test',updated:'2026-03-01'}))
  put('projects.json',JSON.stringify(projects))
  put('about.md','')
  return {put,projects,read:()=>readContent(dir)}
}
test('No empty pages, no drafts, no debug controls',t=>{
  const {put,read}=fixture(t)
  put('projects.json','[]')
  put('posts/_draft.md','# TEST\nHIDDEN_TEST')
  put('posts/.DS_Store','HIDDEN_TEST')
  const site=renderSite(read())
  assert.deepEqual([...site.keys()],['index.html'])
  assert.doesNotMatch(site.get('index.html'),/HIDDEN_TEST|href="\/about\/"/)
  assert.doesNotMatch(site.get('index.html'),/学术主页|idle-cloud\.github\.io/i)
})
test('Stable article paths, a chronological archive and four ripples at most',t=>{
  const {put,read,projects}=fixture(t)
  for (let i=1;i<=6;i++) put('posts/2026-01-0'+i+'-slug-'+i+'.md','# T'+i+'\n\n**'+i+'**')
  projects[0].post='slug-1'
  put('projects.json',JSON.stringify(projects))
  put('about.md','# A & B\n\n[Link](https://example.org/)')
  const content=read(),site=renderSite(content)
  assert.equal([...site.keys()].filter(k=>k.startsWith('read/')).length,8)
  const home=site.get('index.html')
  const entries=JSON.parse(home.match(/const readings=(.*)\n/)[1])
  assert.equal(entries.length,9)
  assert.equal((home.match(/<link rel="canonical"/g)||[]).length,1)
  assert.equal((home.match(/<canvas id="sea"/g)||[]).length,1)
  for(const page of entries){
    assert(site.get('_redirects').includes(page.url+' / 200\n'))
    assert(!bodyOf(site,page).includes('<canvas'))
  }
  const ripples=entries.filter(p=>p.slug).slice(0,4)
  assert.deepEqual(ripples.map(m=>m.title),['T6','T5','T4','T3'])
  assert.match(home,/href="\/about\/" aria-label="个人介绍"/)
  const about=entries.find(p=>p.url==='/about/')
  assert.match(about.body,/<h1 id="readingTitle">A &amp; B<\/h1>/)
  assert.doesNotMatch(home,/idle-cloud\.github\.io/i)
  assert.equal(about.side,'research')
  const blog=bodyOf(site,entries.find(p=>p.url==='/blog/'))
  assert(blog.indexOf('/blog/slug-6/') < blog.indexOf('/blog/slug-1/'))
  const doc=entries.find(p=>p.url==='/blog/slug-1/')
  assert.match(bodyOf(site,doc),/<strong>1<\/strong>/)
  assert.match(bodyOf(site,doc),/href="\/blog\/"/)
  assert.equal(doc.title,'T1')
})
test('Profile and publications open on the water without any old-site links',t=>{
  const {put,read}=fixture(t)
  put('about.md','# A\n\n[hello](mailto:hello@example.org)')
  put('papers.json',JSON.stringify([{name:'Demo',title:'A & B',authors:'A',venue:'V',url:'https://example.org/p'}]))
  const home=renderSite(read()).get('index.html')
  const [item]=JSON.parse(home.match(/const readings=(.*)\n/)[1])
  assert.equal(item.url,'/about/')
  assert.match(item.body,/mailto:hello@example.org/)
  assert.match(item.body,/<details data-paper="Demo">/)
  assert.match(item.body,/A &amp; B/)
  assert.match(item.body,/target="_blank" rel="noopener noreferrer"/)
  put('papers.json',JSON.stringify([{name:'Bad',title:'Bad',authors:'Bad',venue:'V',url:'javascript:alert(1)'}]))
  assert.throws(read,/Invalid paper/)
})
test('Unusable dates, duplicate links and missing references fail the build',t=>{
  const {put,read,projects}=fixture(t)
  projects[0].post='missing'
  put('projects.json',JSON.stringify(projects))
  assert.throws(read,/Unknown article/)
  put('posts/2026-02-01-missing.md','# T\n\ntest')
  put('posts/2026-02-02-missing.md','# T\n\ntest')
  assert.throws(read,/Duplicate blog/)
  put('posts/2026-01-32-test.md','# T\n\ntest')
  assert.throws(read,/YYYY-MM-DD/)
})
test('Markdown cannot inject script or break the JS bundle',t=>{
  const {put,read}=fixture(t)
  put('posts/2026-01-01-test.md','# </script> $&\n\n<script>test</script> [x](javascript:alert(0))')
  const pages=renderSite(read())
  const html=pages.get('index.html')
  assert.equal((html.match(/<\/script>/g)||[]).length,1)
  const entries=JSON.parse(html.match(/const readings=(.*)\n/)[1])
  assert(!bodyOf(pages,entries.find(p=>p.slug)).includes('href="javascript:'))
  assert(!html.includes('<script>test'))
})

test('Distinct project URLs, optional pinning and one shared landscape',t=>{
  const {put,read,projects}=fixture(t)
  projects.push({name:'Other.Work',purpose:'Test',updated:'2020-01-01',featured:true})
  projects[1].featured=false
  put('projects.json',JSON.stringify(projects))
  const content=read(),site=renderSite(content)
  assert.deepEqual(content.projects.filter(p=>p.featured).map(p=>p.slug),['demo-0','demo-2','demo-3','other-work'])
  for(const project of content.projects)assert(site.get('_redirects').includes(project.url+' / 200\n'))
  assert.equal([...site.keys()].filter(k=>k.endsWith('.html')).length,1)
  projects[0].slug='other-work'
  put('projects.json',JSON.stringify(projects))
  assert.throws(read,/Duplicate project/)
  delete projects[0].slug
  put('projects.json',JSON.stringify(projects.map(p=>({...p,featured:true}))))
  assert.throws(read,/At most four/)
  put('projects.json',JSON.stringify(projects.slice(0,1)))
  assert.equal(read().projects.length,1)
})
test('Explicit links in both directions, article references, and missing associations',t=>{
  const {put,read,projects}=fixture(t)
  put('posts/2026-01-01-first.md','# A\n\n[demo](/projects/demo-1/)')
  put('posts/2026-01-02-next.md','# B\n\n[prev](/blog/first/)')
  projects[0].posts=['next','first']
  projects[2].post='first'
  put('projects.json',JSON.stringify(projects))
  const data=read(),site=renderSite(data)
  assert.deepEqual(data.projects.map(p=>p.posts),[['next','first'],['first'],['first'],[]])
  const entries=JSON.parse(site.get('index.html').match(/const readings=(.*)\n/)[1])
  const body=bodyOf(site,entries.find(p=>p.slug==='first'))
  for(const url of ['/projects/demo-0/','/projects/demo-1/','/projects/demo-2/','/blog/next/'])
    assert(body.includes('href="'+url+'"'))
  assert(!body.includes('/projects/demo-3/'))
  projects[0].papers=['missing']
  put('projects.json',JSON.stringify(projects))
  assert.throws(read,/Unknown paper/)
})
test('Large collections leave all article bodies outside the initial document',t=>{
  const {put,read}=fixture(t)
  const text='EXTERNAL_BODY_'.repeat(300)
  for(let i=0;i<100;i++)put('posts/2026-02-01-a-'+i+'.md','# A'+i+'\n\n'+text+i)
  const site=renderSite(read()),home=site.get('index.html')
  const posts=JSON.parse(home.match(/const readings=(.*)\n/)[1]).filter(p=>p.slug)
  assert.equal(posts.length,100)
  assert(!home.includes('EXTERNAL_BODY_'))
  assert(posts.every(p=>!p.body&&bodyOf(site,p).includes(text)))
  const original=posts.find(p=>p.slug==='a-1').asset
  put('posts/2026-02-01-a-1.md','# A1\n\nchanged')
  assert(!renderSite(read()).get('index.html').includes(original))
})
