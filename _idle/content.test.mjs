import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,writeFileSync,mkdirSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {readContent} from './content.mjs'
import {renderSite} from './build.mjs'
import {fileURLToPath} from 'node:url'

function fixture(t) {
  const dir=mkdtempSync(join(tmpdir(),'idle-content-'))
  t.after(()=>rmSync(dir,{force:true,recursive:true}))
  mkdirSync(join(dir,'posts'))
  const put=(name,text)=>writeFileSync(join(dir,name),text)
  const projects=readContent(fileURLToPath(new URL('content/',import.meta.url))).projects
    .map(({name,purpose,updated})=>({name,purpose,updated}))
  put('projects.json',JSON.stringify(projects))
  put('about.md','')
  return {put,projects,read:()=>readContent(dir)}
}
test('No empty pages, no drafts, no debug controls',t=>{
  const {put,read}=fixture(t)
  put('posts/_draft.md','# TEST\nHIDDEN_TEST')
  put('posts/.DS_Store','HIDDEN_TEST')
  const site=renderSite(read())
  assert.deepEqual([...site.keys()],['index.html'])
  assert.doesNotMatch(site.get('index.html'),/HIDDEN_TEST|href="\/about\/"/)
  assert.match(site.get('index.html'),/aria-label="学术主页"/)
})
test('Stable article paths, a chronological archive and four ripples at most',t=>{
  const {put,read,projects}=fixture(t)
  for (let i=1;i<=6;i++) put('posts/2026-01-0'+i+'-slug-'+i+'.md','# T'+i+'\n\n**'+i+'**')
  projects[0].post='slug-1'
  put('projects.json',JSON.stringify(projects))
  put('about.md','# A & B\n\n[Link](https://example.org/)')
  const content=read(),site=renderSite(content)
  assert.equal(site.size,9)
  for (const [path,html] of site) {
    const url='https://idlecloud.me/'+path.replace(/index\.html$/,'')
    const links=html.match(/<link rel="canonical"[^>]*>/g)
    assert.deepEqual(links,['<link rel="canonical" href="'+url+'">'])
  }
  assert.equal(content.posts[0].slug,'slug-6')
  const home=site.get('index.html')
  const ripples=JSON.parse(home.match(/const moments=(.*)\n/)[1])
  assert.deepEqual(ripples.map(m=>m.title),['T6','T5','T4','T3'])
  assert.match(home,/aria-label="个人介绍" href="\/about\/"/)
  const about=site.get('about/index.html')
  assert.match(about,/<h1>A &amp; B<\/h1>/)
  assert.match(about,/href="https:\/\/idle-cloud.github.io\/cv\/"/)
  assert.match(about,/data-reader="research"/)
  const blog=site.get('blog/index.html')
  assert(blog.indexOf('/blog/slug-6/') < blog.indexOf('/blog/slug-1/'))
  const doc=site.get('blog/slug-1/index.html')
  assert.match(doc,/<strong>1<\/strong>/)
  assert.match(doc,/<title>T1 · Idle<\/title>/)
  assert.match(doc,/href="https:\/\/idlecloud.me\/blog\/slug-1\/"/)
  assert.doesNotMatch(doc,/<article id="notes" hidden/)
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
  for(const html of pages.values()){
    assert.equal((html.match(/<\/script>/g)||[]).length,1)
    assert(!html.includes('href="javascript:'))
    assert(!html.includes('<script>test'))
  }
})
