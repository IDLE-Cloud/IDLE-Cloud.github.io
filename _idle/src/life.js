// The lake carries the most recent texts. Older ones have static URLs too.
const moments=/*LIFE*/[]
let chosen=-1
const modal=()=>!$('#notes').hidden
function enterLife(){
  chosen=-1
  const bank=$('#moments')
  bank.replaceChildren()
  bank.hidden=!moments.length
  for(const [i,entry] of moments.entries()){
    const b=document.createElement('button')
    b.dataset.n=i
    b.setAttribute('aria-label',entry.title)
    waterTarget(b,()=>showNote(i))
    bank.append(b)
  }
  placeBank()
}
function readInPlace(){
  resetApproach()
  $('#lake').inert=true
  $('#moments').hidden=true
  const box=$('#notes')
  box.hidden=false;box.scrollTop=0
  box.focus({preventScroll:true})
}
function showNote(i,record=true){
  const item=moments[i]
  if(!item)return
  if(record&&location.protocol!=='file:'){
    const action=modal()?'replaceState':'pushState'
    history[action]({note:item.url},'',item.url)
  }
  chosen=i
  // HTML is generated at build time with raw HTML in Markdown disabled.
  $('#leaf').innerHTML=item.body
  readInPlace()
}
function closeNotes(fromHistory=false){
  if(!modal())return
  if(el.dataset.reader){
    location.replace('/#/'+el.dataset.reader)
    return
  }
  if(!fromHistory&&history.state?.note){history.back();return}
  $('#lake').inert=false
  $('#notes').hidden=true
  $('#moments').hidden=!moments.length
  $('#moments').children[chosen]?.focus({preventScroll:true})
  ridgeStatus()
}
