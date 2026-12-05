// #region 配置与相册数据
// 配置与数据：城市相册、照片路径与地图坐标共用同一城市 key。

const albums = window.travelAlbums;
if (!albums) throw new Error('照片资料未加载。请确认 photo-data.js 在 travel.js 之前加载。');
// #endregion

// 相册缩略图路径是可推导的：
//   assets/photos/<城市>/<名字>.<ext>  →  assets/photos/<城市>/thumbs/<名字>.webp
// 缩略图由 tools/optimize-images.py --thumbs 生成。photo.thumb 可以显式覆盖这条规则。
function thumbOf(photo) {
  if (photo.thumb) return photo.thumb;
  const src = photo.src || '';
  const match = src.match(/^(.*)\/([^/]+)\.[A-Za-z0-9]+$/);
  return match ? `${match[1]}/thumbs/${match[2]}.webp` : src;
}

// #region 城市坐标与地图配置
// 城市坐标与相册共用城市 key，新增地点只需维护这里和上方照片列表。

const cityLocations = {
 harbin:[126.535,45.803,10,18],changchun:[125.3245,43.8868,-10,18],changbaishan:[128.05,42.03,10,18],baotou:[109.84,40.66,-10,-12],moscow:[105.5,45,-10,-12],
 beijing:[116.405,39.905,-16,-24],chengde:[117.963,40.953,18,-16],langfang:[116.684,39.538,-30,18],baoding:[115.48,38.87,-28,32],tianjin:[117.2,39.12,28,4],
 changzhi:[113.117,36.195,-10,-12],taian:[117.087,36.2,-10,26],qingdao:[120.383,36.067,10,18],weihai:[122.12,37.513,10,-12],
 yancheng:[120.163,33.348,10,-12],nanjing:[118.797,32.06,-16,8],suzhou:[120.585,31.299,10,16],shanghai:[121.473,31.23,32,-7],
 ganzhou:[114.935,25.831,10,18],jian:[114.992,27.113,-16,-9],huizhou:[114.416,23.112,22,-10],shenzhen:[114.058,22.543,22,23],nanchang:[115.858,28.683,10,-12],lushan:[116.02,29.59,-12,-16],wuhan:[114.305,30.593,-14,-14],
 changsha:[112.939,28.228,-10,20],zhangjiajie:[110.479,29.127,-12,-12],chengdu:[104.066,30.572,-10,-12],chongqing:[106.552,29.563,10,18]
};
const MAP_CONFIG = {
 url: 'assets/maps/china-map.svg?v=20260926-remove-bj-tj',
 svgNamespace: 'http://www.w3.org/2000/svg',
 projection: {longitudeStart: 73, latitudeTop: 54, xScale: 12, yScale: 15, xOffset: 30, yOffset: 25},
 zoom: {min: 1, max: 5, step: 1.18},
 marker: {dotRadius: 4.5, leaderLineEndOffset: 4, beijingStar: {outerRadius: 10, innerRadius: 4.25}}
};
const LABEL_LAYOUT = {
 characterWidth: 13,
 horizontalPadding: 6,
 bounds: {startLeftOffset: 2, endRightOffset: 2, topOffset: 11, bottomOffset: 4},
 candidates: {angleOffsets: [0,Math.PI/4,-Math.PI/4,Math.PI/2,-Math.PI/2,Math.PI*.75,-Math.PI*.75,Math.PI], distances: [16,23,31,40]},
 nearbyCityDistance: 55,
 pinAvoidDistance: 10,
 pinBufferDistance: 22,
 pinOverlapPenalty: 100000,
 pinBufferPenalty: 500,
 labelOverlapPenalty: 10000,
 distancePenalty: 2
};
const SHORTCUT_CONFIG = {priorities: {beijing: 2, ganzhou: 1}};
// #endregion

async function mountTravelMap(mapHost, openCityAlbum, signal) {

 // #region 页面初始化与地图加载
 // 地图加载：外部 SVG 仍作为真正的内联 SVG 插入页面。

 const response=await fetch(MAP_CONFIG.url,{signal});
 if(!response.ok)throw new Error(`无法加载地图：${response.status}`);
 const mapMarkup=await response.text();
 if(signal.aborted||!mapHost.isConnected)return;
 const mapDocument=new DOMParser().parseFromString(mapMarkup,'image/svg+xml');
 const map=document.importNode(mapDocument.documentElement,true);
 if(map.nodeName.toLowerCase()!=='svg'||map.namespaceURI!==MAP_CONFIG.svgNamespace||!map.classList.contains('china-map'))throw new Error('地图文件格式无效。');
 mapHost.replaceChildren(map);
 mapHost.removeAttribute('aria-busy');
 // #endregion

 // #region 地图缩放
 // 地图缩放：按住 Ctrl 时以鼠标位置为中心缩放 SVG 视口。

if (map.viewBox && map.getBoundingClientRect) {
 const initialViewBox = map.viewBox.baseVal;
 const mapBounds = {
  x: initialViewBox.x,
  y: initialViewBox.y,
  width: initialViewBox.width,
  height: initialViewBox.height
 };
 map.addEventListener('wheel', event => {
  if (!event.ctrlKey) return;
  event.preventDefault();
  const rect = map.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const viewBox = map.viewBox.baseVal;
  const zoom = mapBounds.width / viewBox.width;
  const nextZoom = Math.min(MAP_CONFIG.zoom.max, Math.max(MAP_CONFIG.zoom.min, zoom * (event.deltaY < 0 ? MAP_CONFIG.zoom.step : 1 / MAP_CONFIG.zoom.step)));
  if (nextZoom === zoom) return;
  const pointX = viewBox.x + ((event.clientX - rect.left) / rect.width) * viewBox.width;
  const pointY = viewBox.y + ((event.clientY - rect.top) / rect.height) * viewBox.height;
  const nextWidth = mapBounds.width / nextZoom;
  const nextHeight = mapBounds.height / nextZoom;
  const nextX = Math.min(mapBounds.x + mapBounds.width - nextWidth, Math.max(mapBounds.x, pointX - ((pointX - viewBox.x) / viewBox.width) * nextWidth));
  const nextY = Math.min(mapBounds.y + mapBounds.height - nextHeight, Math.max(mapBounds.y, pointY - ((pointY - viewBox.y) / viewBox.height) * nextHeight));
  map.setAttribute('viewBox', `${nextX} ${nextY} ${nextWidth} ${nextHeight}`);
  map.classList.toggle('is-zoomed', nextZoom > MAP_CONFIG.zoom.min);
 }, {passive:false});
}
 // #endregion

 // #region 城市标签布局
function createSvgElement(tag,attrs) {const element=document.createElementNS(MAP_CONFIG.svgNamespace,tag);for(const [k,v] of Object.entries(attrs))element.setAttribute(k,v);return element;}

// 城市标记：先为密集区域排布标签，尽量避免标签与标记重叠。

const cityEntries=Object.entries(cityLocations).map(([key,[lon,lat,dx,dy]])=>({key,x:(lon-MAP_CONFIG.projection.longitudeStart)*MAP_CONFIG.projection.xScale+MAP_CONFIG.projection.xOffset,y:(MAP_CONFIG.projection.latitudeTop-lat)*MAP_CONFIG.projection.yScale+MAP_CONFIG.projection.yOffset,dx,dy}));
const labelPlacements={};
const placedLabels=[];
const distanceToRect=(x,y,rect)=>Math.hypot(Math.max(rect.left-x,0,x-rect.right),Math.max(rect.top-y,0,y-rect.bottom));
const labelRect=(x,y,anchor,name)=>{
 const width=name.length*LABEL_LAYOUT.characterWidth+LABEL_LAYOUT.horizontalPadding;
 return anchor==='end'
  ? {left:x-width,right:x+LABEL_LAYOUT.bounds.endRightOffset,top:y-LABEL_LAYOUT.bounds.topOffset,bottom:y+LABEL_LAYOUT.bounds.bottomOffset}
  : {left:x-LABEL_LAYOUT.bounds.startLeftOffset,right:x+width,top:y-LABEL_LAYOUT.bounds.topOffset,bottom:y+LABEL_LAYOUT.bounds.bottomOffset};
};
const overlaps=(a,b)=>Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));
const labelCandidates=(entry)=>{
 const preferredAngle=Math.atan2(entry.dy,entry.dx);
 return LABEL_LAYOUT.candidates.distances.flatMap(distance=>LABEL_LAYOUT.candidates.angleOffsets.map(angleOffset=>{
  const angle=preferredAngle+angleOffset;
  const dx=Math.cos(angle)*distance;
  const dy=Math.sin(angle)*distance;
  return {dx,dy,anchor:dx<0?'end':'start'};
 }));
};
const nearbyCount=entry=>cityEntries.filter(other=>other!==entry&&Math.hypot(entry.x-other.x,entry.y-other.y)<LABEL_LAYOUT.nearbyCityDistance).length;
for(const entry of [...cityEntries].sort((a,b)=>nearbyCount(b)-nearbyCount(a))) {
 const name=albums[entry.key].name;
 let best;
 for(const candidate of labelCandidates(entry)) {
  const x=entry.x+candidate.dx;
  const y=entry.y+candidate.dy;
  const rect=labelRect(x,y,candidate.anchor,name);
  let score=Math.hypot(candidate.dx,candidate.dy)*LABEL_LAYOUT.distancePenalty;
  for(const other of cityEntries) {
   if(other===entry) continue;
   const distance=distanceToRect(other.x,other.y,rect);
   if(distance<LABEL_LAYOUT.pinAvoidDistance) score+=LABEL_LAYOUT.pinOverlapPenalty;
   else if(distance<LABEL_LAYOUT.pinBufferDistance) score+=(LABEL_LAYOUT.pinBufferDistance-distance)*LABEL_LAYOUT.pinBufferPenalty;
  }
  for(const other of placedLabels) score+=overlaps(rect,other.rect)*LABEL_LAYOUT.labelOverlapPenalty;
  if(!best||score<best.score) best={...candidate,score};
 }
 labelPlacements[entry.key]=best;
 placedLabels.push({rect:labelRect(entry.x+best.dx,entry.y+best.dy,best.anchor,name)});
}
 // #endregion

 // #region 城市标记绘制
for(const entry of cityEntries) {
 const {key,x,y}=entry;
 const {dx,dy,anchor}=labelPlacements[key];
 const name=albums[key].name;
 const pin=createSvgElement('g',{class:`city-pin${key==='moscow'?' moscow-pin':''}`,role:'button',tabindex:'0','data-city':key,'aria-label':`打开${name}相册`});
 if(key!=='moscow') {
  pin.append(createSvgElement('line',{x1:x,y1:y,x2:x+dx,y2:y+dy-MAP_CONFIG.marker.leaderLineEndOffset,class:'city-leader','stroke-width':'.7','pointer-events':'none'}));
  if(key==='beijing') {
   const points=Array.from({length:10},(_,index)=>{
    const angle=-Math.PI/2+index*Math.PI/5;
    const radius=index%2===0?MAP_CONFIG.marker.beijingStar.outerRadius:MAP_CONFIG.marker.beijingStar.innerRadius;
    return `${x+Math.cos(angle)*radius},${y+Math.sin(angle)*radius}`;
   }).join(' ');
   pin.append(createSvgElement('polygon',{points,class:'capital-star'}));
  } else pin.append(createSvgElement('circle',{cx:x,cy:y,r:MAP_CONFIG.marker.dotRadius,class:'pin-dot'}));
 }
 const label=createSvgElement('text',{x:x+dx,y:y+dy,'text-anchor':anchor});label.textContent=name;pin.append(label);map.append(pin);
 pin.addEventListener('click', () => openCityAlbum(key), { signal });
 pin.addEventListener('keydown', event => {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  event.preventDefault();
  openCityAlbum(key);
 }, { signal });
}
 // #endregion
}

function mountCityShortcuts(openCityAlbum, signal) {
  const shortcuts = document.querySelector('.city-shortcuts');
  const photoCount = key => albums[key].photos.length + (albums[key].sections || [])
    .reduce((count, section) => count + section.photos.length, 0);
  const priority = key => SHORTCUT_CONFIG.priorities[key] || 0;
  const keys = Object.keys(albums).sort((a, b) =>
    priority(b) - priority(a) || photoCount(b) - photoCount(a) ||
    albums[a].name.localeCompare(albums[b].name, 'zh-CN'));
  for (const key of keys) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.city = key;
    button.textContent = albums[key].name;
    button.addEventListener('click', () => openCityAlbum(key), { signal });
    shortcuts.append(button);
  }
}

 // #region 相册交互
// 相册交互：城市相册、分区、缩略图和大图浏览共用同一组状态。

function mountTravelAlbums(signal) {
const albumDialog = document.querySelector('#city-album');
const photoViewerDialog = document.querySelector('#photo-viewer');
const photoStage = document.querySelector('#photo-stage');
const fullPhoto = document.querySelector('#full-photo');
let activeAlbum, activeAlbumKey, activeIndex = 0, activePhotos = [];
let photoZoom = 1, photoPanX = 0, photoPanY = 0, photoZoomFrame, photoFitFrame, photoDrag;
signal.addEventListener('abort', () => {
  cancelPhotoFrames();
  if(photoViewerDialog.open)photoViewerDialog.close();
  if(albumDialog.open)albumDialog.close();
  document.body.classList.remove('album-open');
}, {once:true});
const albumSectionNav=document.createElement('div');albumSectionNav.className='album-sections';
document.querySelector('#album-grid').before(albumSectionNav);
function openCityAlbum(key) {
  activeAlbum = albums[key];activeAlbumKey=key;
  if(!activeAlbum)return;
  const quote=document.querySelector('#album-quote');
  const hasQuote=Boolean(!activeAlbum.sections&&activeAlbum.quote&&activeAlbum.quote.trim()&&activeAlbum.quote.trim()!=='无');
  quote.textContent=hasQuote?activeAlbum.quote.trim():'';quote.hidden=!hasQuote;
  if(activeAlbum.sections) renderCitySections(); else renderPhotoGrid(activeAlbum.photos,activeAlbum.name);
  if(!albumDialog.open)albumDialog.showModal(); document.body.classList.add('album-open');
}
// 相册格子做成"撕纸线稿"纸片：paper-sketch.js 负责把缩略图变成米色纸张 + 同位置线稿 + 撕口。
// 纸片上那两行小字取现有数据 —— 标题用 photo.note，退了用城市/分区的 quote，再退用城市名。
function plateText(value) {
 const text=(value||'').trim();
 return text&&text!=='无'?text:'';
}
function appendPhotoButtons(photos,grid,place,fallback) {
 const album=activeAlbum;
 const fallbackTitle=plateText(fallback)||album.name;
 const placeName=place||album.name;
 photos.forEach((photo,index) => {
  const button=document.createElement('button'); button.type='button';
  button.setAttribute('data-paper-sketch',''); button.classList.add('paper-plate');
  button.setAttribute('aria-label',`查看照片 ${index+1}：${photo.caption || album.name}`);
  const img=document.createElement('img'); img.src=thumbOf(photo);
  img.alt=photo.caption || album.name; img.loading='lazy';
  img.dataset.paperTitle=plateText(photo.note)||fallbackTitle;
  img.dataset.paperPlace=placeName;
  button.append(img); button.addEventListener('click',()=>{activePhotos=photos;activeIndex=index;renderPhotoViewer();photoViewerDialog.showModal();});grid.append(button);
 });
 window.PaperSketch?.mount(grid);
}
function renderCitySections() {
  document.querySelector('#album-title').textContent=activeAlbum.name;
  albumSectionNav.classList.add('album-section-nav');albumSectionNav.replaceChildren();albumSectionNav.hidden=false;
  const grid=document.querySelector('#album-grid');grid.classList.add('album-city-sections');grid.replaceChildren();
  document.querySelector('#album-empty').hidden=true;
  activeAlbum.sections.forEach((section,index)=>{
    const id=`${activeAlbumKey}-section-${index}`;
    const button=document.createElement('button');button.type='button';button.textContent=section.name;
    button.onclick=()=>document.querySelector(`#${id}`)?.scrollIntoView?.({behavior:'smooth',block:'start'});
    albumSectionNav.append(button);
    const sectionElement=document.createElement('section');sectionElement.id=id;sectionElement.className='album-city-section';
    const headingWrap=document.createElement('div');headingWrap.className='album-section-heading';
    const heading=document.createElement('h3');heading.textContent=section.name;headingWrap.append(heading);
    const sectionQuote=plateText(section.quote);
    const hasQuote=Boolean(sectionQuote);
    if(hasQuote){const quote=document.createElement('p');quote.className='album-section-quote';quote.textContent=sectionQuote;headingWrap.append(quote);}
    const photoGrid=document.createElement('div');photoGrid.className='album-grid';
    appendPhotoButtons(section.photos,photoGrid,`${activeAlbum.name} · ${section.name}`,sectionQuote);
    sectionElement.append(headingWrap,photoGrid);grid.append(sectionElement);
  });
}
function renderPhotoGrid(photos,title) {
  activePhotos=photos;albumSectionNav.classList.remove('album-section-nav');albumSectionNav.hidden=true;
  document.querySelector('#album-title').textContent = title;
  const grid = document.querySelector('#album-grid'); grid.classList.remove('album-city-sections');grid.replaceChildren();
  document.querySelector('#album-empty').hidden = photos.length > 0;
  appendPhotoButtons(photos,grid,title,plateText(activeAlbum.quote));
}
function renderPhotoViewer() {
  const photos=activePhotos; const photo=photos[activeIndex];
  resetPhotoZoom();
  fullPhoto.style.visibility='hidden';fullPhoto.src=photo.src;fullPhoto.alt=photo.caption || activeAlbum.name;
  if(fullPhoto.complete)schedulePhotoFit();
  const note=document.querySelector('#photo-caption');
  const hasNote=Boolean(photo.note && photo.note.trim() && photo.note.trim()!=='无');
  note.textContent=hasNote ? photo.note.trim() : '';
  note.hidden=!hasNote;
  document.querySelector('#photo-count').textContent=`${activeIndex+1} / ${photos.length}`;
  document.querySelector('#prev-photo').disabled=activeIndex===0;
  document.querySelector('#next-photo').disabled=activeIndex===photos.length-1;
}
function cancelPhotoFrames() {
 if(photoZoomFrame)cancelAnimationFrame(photoZoomFrame);
 if(photoFitFrame)cancelAnimationFrame(photoFitFrame);
 photoZoomFrame=undefined;
 photoFitFrame=undefined;
}
function resetPhotoZoom() {
 photoZoom=1;photoPanX=0;photoPanY=0;photoDrag=undefined;
 cancelPhotoFrames();
 fullPhoto.style.transform='';
 photoStage.classList.remove('is-zoomed','is-dragging');
}
function schedulePhotoFit() {
 if(photoFitFrame||signal.aborted)return;
 photoFitFrame=requestAnimationFrame(fitPhotoToStage);
}
function fitPhotoToStage() {
 photoFitFrame=undefined;
 if(!photoViewerDialog.open||!fullPhoto.naturalWidth||!fullPhoto.naturalHeight)return;
 const availableWidth=photoStage.clientWidth;
 const availableHeight=photoStage.clientHeight;
 if(!availableWidth||!availableHeight){schedulePhotoFit();return;}
 const fitScale=Math.min(1,availableWidth/fullPhoto.naturalWidth,availableHeight/fullPhoto.naturalHeight);
 fullPhoto.style.width=`${Math.round(fullPhoto.naturalWidth*fitScale)}px`;
 fullPhoto.style.height=`${Math.round(fullPhoto.naturalHeight*fitScale)}px`;
 fullPhoto.style.visibility='visible';
 clampPhotoPan();schedulePhotoTransform();
}
function clampPhotoPan() {
 const maxX=Math.max(0,(fullPhoto.offsetWidth*photoZoom-photoStage.clientWidth)/2);
 const maxY=Math.max(0,(fullPhoto.offsetHeight*photoZoom-photoStage.clientHeight)/2);
 photoPanX=Math.min(maxX,Math.max(-maxX,photoPanX));
 photoPanY=Math.min(maxY,Math.max(-maxY,photoPanY));
}
function schedulePhotoTransform() {
 if(photoZoomFrame||signal.aborted)return;
 photoZoomFrame=requestAnimationFrame(()=>{
  fullPhoto.style.transform=`translate3d(${photoPanX}px,${photoPanY}px,0) scale(${photoZoom})`;
  photoStage.classList.toggle('is-zoomed',photoZoom>1);
  photoZoomFrame=undefined;
 });
}
 // #endregion

 // #region 页面事件
document.querySelector('#close-album').onclick=()=>albumDialog.close();
document.querySelector('#back-album').onclick=()=>photoViewerDialog.close();
// 大图查看器自己的关闭按钮。Esc 和点空白也能关，但独立按钮更直白。
document.querySelector('#close-viewer').onclick=()=>photoViewerDialog.close();
fullPhoto.addEventListener('load',schedulePhotoFit,{signal});
photoStage.addEventListener('wheel',event=>{
 if(!fullPhoto.complete)return;
 event.preventDefault();
 const oldZoom=photoZoom;
 const nextZoom=Math.min(3,Math.max(.5,photoZoom*(event.deltaY<0?1.15:1/1.15)));
 if(nextZoom===photoZoom)return;
 photoZoom=nextZoom;
 const bounds=photoStage.getBoundingClientRect();
 const focusX=event.clientX-bounds.left-bounds.width/2;
 const focusY=event.clientY-bounds.top-bounds.height/2;
 photoPanX=focusX-(focusX-photoPanX)*(photoZoom/oldZoom);
 photoPanY=focusY-(focusY-photoPanY)*(photoZoom/oldZoom);
 clampPhotoPan();schedulePhotoTransform();
}, {passive:false});
photoStage.addEventListener('pointerdown',event=>{
 if(photoZoom<=1)return;
 event.preventDefault();
 photoDrag={pointerId:event.pointerId,startX:event.clientX,startY:event.clientY,panX:photoPanX,panY:photoPanY};
 photoStage.setPointerCapture(event.pointerId);
 photoStage.classList.add('is-dragging');
});
photoStage.addEventListener('pointermove',event=>{
 if(!photoDrag||photoDrag.pointerId!==event.pointerId)return;
 photoPanX=photoDrag.panX+event.clientX-photoDrag.startX;
 photoPanY=photoDrag.panY+event.clientY-photoDrag.startY;
 clampPhotoPan();schedulePhotoTransform();
});
const finishPhotoDrag=event=>{
 if(!photoDrag||photoDrag.pointerId!==event.pointerId)return;
 photoDrag=undefined;photoStage.classList.remove('is-dragging');
 if(photoStage.hasPointerCapture(event.pointerId))photoStage.releasePointerCapture(event.pointerId);
};
photoStage.addEventListener('pointerup',finishPhotoDrag);
photoStage.addEventListener('pointercancel',finishPhotoDrag);
albumDialog.addEventListener('close',()=>document.body.classList.remove('album-open'),{signal});
photoViewerDialog.addEventListener('close',resetPhotoZoom,{signal});
albumDialog.addEventListener('click',event=>{
 const rect=albumDialog.getBoundingClientRect?.();
 if(rect&&event.clientX<rect.left||rect&&event.clientX>rect.right||rect&&event.clientY<rect.top||rect&&event.clientY>rect.bottom) albumDialog.close();
});
photoViewerDialog.addEventListener('click',event=>{
 const rect=photoViewerDialog.getBoundingClientRect();
 if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom) photoViewerDialog.close();
});
 document.querySelector('#prev-photo').onclick=()=>{if(activeIndex>0){activeIndex--;renderPhotoViewer();}};
 document.querySelector('#next-photo').onclick=()=>{if(activeIndex<activePhotos.length-1){activeIndex++;renderPhotoViewer();}};
 photoViewerDialog.addEventListener('keydown',e=>{if(e.key==='ArrowLeft')document.querySelector('#prev-photo').click();if(e.key==='ArrowRight')document.querySelector('#next-photo').click();});
 // #endregion
 return openCityAlbum;
}

// #region 页面启动
(window.sitePageModules ??= {}).travel = function mountTravel(signal) {
 const mapHost=document.querySelector('#china-map-host');
 if(!mapHost)return;
 const openCityAlbum = mountTravelAlbums(signal);
 mountCityShortcuts(openCityAlbum, signal);
 mountTravelMap(mapHost, openCityAlbum, signal).catch(error=>{
  if(signal.aborted||!mapHost.isConnected)return;
  console.error(error);
  mapHost.removeAttribute('aria-busy');
  mapHost.replaceChildren(Object.assign(document.createElement('p'),{className:'map-loading',textContent:'地图暂时无法加载，请稍后刷新页面。'}));
 });
};
// #endregion
