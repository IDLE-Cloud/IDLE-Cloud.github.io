// A project address can be opened from a shore, an article or a shared link.
// Reuse the visitor's actual ridge when there is one. A cold visit starts at
// reading distance, so a shared URL never needs an introductory gesture.
let activeProject=null
function recordProject(project){
  if(location.protocol!=='file:'&&location.pathname!==project.url)
    history.pushState(null,'',project.url)
  setReadingTitle(project)
}
function showProject(project,restoring=false){
  if(free)rest(false)
  if(!restoring)rememberScroll()
  if(modal())closeNotes(true)
  if(!restoring)recordProject(project)
  else setReadingTitle(project)
  if(activeProject===project&&inMountain()&&restoring)return
  layout('research')
  if(selectedProject>=0)focusProject(-1)
  if(!inMountain()){
    entryProject=project
    seekMountain(1,false,!restoring)
  }else{
    chooseOrigin(project)
    walk.source=path0||project
    walk.frame=-1e4
    walk.turn=walk.yaw=walk.angular=walk.lean=0
    seekMountain(1,false,!restoring)
  }
  if(restoring){
    walk.depth=1
    walk.flight=null
  }
  run()
}
function projectViews(project){
  if(!project)return bibliography.map(paper=>({paper})).slice(0,2)
  const papers=project.papers.map(name=>bibliography.find(p=>p.name===name)).filter(Boolean)
  const articles=project.posts.map(slug=>byPath('/blog/'+slug+'/')).filter(Boolean)
  const views=[]
  if(papers.length)views.push({paper:papers[0]})
  if(articles.length)views.push({article:articles[0]})
  else if(papers.length>1)views.push({paper:papers[1]})
  return views
}
function turnToPaper(){
  const angle=walk.turn
  orbitBy(PI/2-angle+tau*round((angle-PI/2)/tau))
  if(walk.end<.8)seekMountain(1)
}
function projectText(project,article){
  const line=document.createElement('p'),footer=document.createElement('footer')
  const anchor=(href,text)=>{
    const a=document.createElement('a')
    a.href=href;a.textContent=text
    return a
  }
  if(article){
    line.append(anchor(article.url,article.title))
    line.className='article-title'
  }else{
    line.textContent=project.purpose
  }
  const repo=anchor('https://github.com/IDLE-Cloud/'+encodeURIComponent(project.name),'GitHub')
  repo.target='_blank';repo.rel='noopener noreferrer'
  footer.append(repo)
  const paper=sideViews[0]?.paper
  if(paper){
    const a=anchor('/about/#paper-'+encodeURIComponent(paper.name),paper.venue)
    a.onclick=e=>{
      if(e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return
      e.preventDefault()
      turnToPaper()
    }
    footer.append(a)
  }
  if(!article&&project.posts.length){
    const post=byPath('/blog/'+project.posts[0]+'/')
    const link=anchor(post.url,post.title)
    link.className='latest-post'
    footer.append(link)
  }
  detailsBox.replaceChildren(line,footer)
}
