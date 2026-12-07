/* Love Chat R57 — private attachments and contextual update replies.
   Shared pure helpers are used by the app and the isolated review fixture. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.LorieChatEnhancements=api;})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const MAX=10*1024*1024,UID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,MEDIA=/^\[love-media:(audio|image|video):([a-f0-9-]{36}\/[a-f0-9-]{36}\.[a-z0-9]+)\]$/mi;
const formats={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif','image/heic':'heic','image/heif':'heif','video/mp4':'mp4','video/quicktime':'mov','audio/webm':'webm','audio/mp4':'m4a','audio/mpeg':'mp3','audio/wav':'wav','audio/ogg':'ogg'};
const clean=v=>String(v??'').replace(/\r\n?/g,'\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').trim();
const clip=(s,n)=>{let a=Array.from(clean(s));return a.length>n?a.slice(0,n-1).join('')+'…':a.join('')};
const oneLine=v=>clean(v).replace(/\s+/g,' ');
function parseMessage(raw){
 let body=String(raw||''),quote=null;
 if(body.startsWith('↪ Reply to ')){let end=body.indexOf('\n\n');if(end>=0){let header=body.slice(11,end), m=header.match(/(?:^|\n)\[update:([0-9a-f-]{36})\]$/i);if(m&&UID.test(m[1])){header=header.slice(0,m.index).trim();quote={text:header,sourceId:m[1]};}else quote={text:header,sourceId:null};body=body.slice(end+2);}}
 const media=MEDIA.exec(body),caption=media?body.replace(media[0],'').trim():body;
 return {quote,media,caption,body};
}
function mediaLabel(media){if(!media)return '';return media[1]==='audio'?'🎙️ Voice note':media[1]==='video'?'🎥 Video':/\.gif$/i.test(media[2])?'GIF':'📷 Photo';}
function messageSummary(raw){const p=parseMessage(raw);return [mediaLabel(p.media),clip(p.caption,140)].filter(Boolean).join(' · ')||'Message';}
function updateContext(rec,author){
 const category=clip(oneLine(rec?.category||rec?.title||'Update'),70),who=clip(oneLine(author),40),raw=clean(rec?.body||rec?.description),media=MEDIA.exec(raw),body=media?raw.replace(media[0],mediaLabel(media)):raw;
 const text=category+' · '+who+(body?'\n'+clip(body.replace(/\n{2,}/g,'\n').replace(/^\[update:[^\n]*\]$/gmi,'[update]'),1050):'');
 return text+(UID.test(rec?.id||'')?'\n[update:'+rec.id+']':'');
}
function displayContext(context){return String(context||'').replace(/\n\[update:[0-9a-f-]{36}\]$/i,'').trim();}
function linkBody(body,ctx){const value=clean(body),context=clean(ctx).replace(/\n{2,}/g,'\n');return context?'↪ Reply to '+context+'\n\n'+value:value;}
function mediaBody(kind,path,caption='',ctx=null){if(!/^(audio|image|video)$/.test(kind)||!MEDIA.test('[love-media:'+kind+':'+path+']'))throw Error('Invalid media path.');return linkBody([clean(caption),'[love-media:'+kind+':'+path+']'].filter(Boolean).join('\n'),ctx);}
function moodOption(rec){const a=clean(rec?.body).split('\n');return oneLine(a[1]||a[0]||'');}
function reactionIdeas(rec){
 const category=oneLine(rec?.category).toLowerCase(),v=moodOption(rec).toLowerCase(),note=clean(rec?.body).split('\n').slice(2).join('\n');
 const exact={
 'amazing':['🎉 Celebrate the amazing day','I love hearing that your day has been amazing, my love! Tell me the best part — let’s celebrate it together. 💜'],
 'good':['☀️ Enjoy the good day','I’m glad today has been good to you, my love. I hope the rest of it treats you just as kindly. 💜'],
 'okay':['💜 Check in gently','An okay day is okay too, my love. No pressure to make it better. I’m here if you want to talk or just have company. 💜'],
 'stressed':['🫂 Offer support','I hear you’re feeling stressed, my love. What can I take off your plate? You don’t have to handle everything on your own. 💜'],
 'sad':['🫂 Send comfort','I’m sorry you’re feeling sad today, my love. I wish I could hold you. I’m here to listen, no need to pretend you’re okay. 💜'],
 'exhausted':['🌙 Encourage rest','You sound exhausted, my love. Please give yourself permission to rest. Let me know how I can make tonight easier for you. 💜'],
 'overwhelmed':['🫂 Help with the overwhelm','That sounds like a lot to carry at once, my love. Let’s take it one thing at a time. What would help most right now? 💜'],
 'lonely':['📞 Offer company','I’m sorry today feels lonely, my love. Want to call when you’re free? I’d love to keep you company. 💜'],
 'excited':['🤩 Share the excitement','Your excitement is contagious, my love! Tell me everything — I want to share this moment with you. 💜'],
 'proud of myself':['🏆 Celebrate their achievement','I’m proud of you too, my love. You deserve to recognize the work you put in. I want to celebrate this win with you! 💜'],
 'need extra love':['💕 Give extra reassurance','Extra love coming your way, my love. You are appreciated, wanted and loved. Tell me whether you need a call, a hug, or a little quiet company. 💜']};
 if(/check.?in|check in|mood/i.test(category)&&exact[v]){
  const about=note.toLowerCase();
  if(/work|shift|manager|office|coworker/.test(about)&&['stressed','overwhelmed','exhausted','sad'].includes(v))return [exact[v][0],'I hear what you said about work, my love. That sounds draining. When you’re home, let’s slow down — do you want to vent or just relax together? 💜'];
  if(/exam|test|interview|assignment/.test(about)&&['proud of myself','amazing','excited','good'].includes(v))return [exact[v][0],'I love hearing your update about what you’ve been working toward, my love. You deserve to celebrate the effort you put in. Tell me the best part! 💜'];
  if(/promotion|promoted|new job|job offer/.test(about)&&['proud of myself','amazing','excited','good'].includes(v))return [exact[v][0],'That career news is worth celebrating, my love! I’m proud of your effort and I want to hear every detail. 💜'];
  if(/sleep|rest|tired|long day/.test(about)&&['exhausted','stressed','overwhelmed'].includes(v))return [exact[v][0],'I read what you said about needing rest, my love. Please take tonight at your own pace. I’m here if you need company or want me to help with anything. 💜'];
  return exact[v];
 }
 if(/battery/.test(category)){let low=/^0%|^25%|^50%|low energy|need rest|recharge/.test(v);return low?['🔋 Respect their energy','I hear that your battery is at '+(moodOption(rec)||'a low level')+'. Take the recharge time you need, my love. No pressure from me. 💜']:['⚡ Share their energy','I love that you’re feeling energized today! Want to make time for something fun together? 💜'];}
 if(/miss/.test(category))return ['💜 Miss you too','I miss you too, my love. I’m counting down to our next hug. 💜'];
 if(/gratitude/.test(category))return ['🌻 Appreciate the little things','Thank you for taking the time to write this, my love. I appreciate you noticing the little things we do for each other. 💜'];
 if(/morning/.test(category))return ['☀️ Return the morning love','Good morning, my love! Your message made my morning sweeter. I hope today is kind to you. 💜'];
 if(/night|bedtime/.test(category))return ['🌙 Send goodnight love','Goodnight, my love. Rest well and know how much I appreciate you. 💜'];
 if(/compliment/.test(category))return ['🥰 Return the compliment','You just made me smile, my love. I’m so lucky I get to be your person. 💜'];
 if(/goal|bucket|dream|wish/.test(category))return ['✨ Encourage their idea','I love hearing what you’re imagining for us. Let’s talk about how we can make this happen together. 💜'];
 if(/peace|apology/.test(category))return ['🕊️ Respond with care','Thank you for being honest with me, my love. I want to understand you and work through this together, at a pace that feels right for us. 💜'];
 if(/post|memory/.test(category))return ['💌 Respond to the moment','Thank you for sharing this little moment with me, my love. 💜'];
 return ['💬 Reply thoughtfully','I read your update, my love. Tell me more when you’re ready. 💜'];
}
function clipboardFile(dt){if(!dt)return null;return Array.from(dt.files||[]).find(f=>f.type?.startsWith('image/')||/\.(gif|png|jpe?g|webp|heic|heif)$/i.test(f.name||''))||Array.from(dt.items||[]).filter(i=>i.kind==='file'&&i.type.startsWith('image/')).map(i=>i.getAsFile()).find(Boolean)||null;}
function gifURL(raw){try{const u=new URL(String(raw||'').trim());const h=u.hostname.toLowerCase();if(u.protocol!=='https:'||u.username||u.password||u.port||!/\.gif$/i.test(u.pathname)||!(/^(?:media\d*\.)?giphy\.com$|^i\.giphy\.com$|^(?:media\d*\.)?tenor\.com$/i.test(h)))return null;return u.href;}catch{return null}}
async function fetchGif(raw,fetcher=fetch){const url=gifURL(raw);if(!url)throw Error('Paste a direct GIPHY or Tenor GIF URL, or choose a saved GIF.');const r=await fetcher(url,{credentials:'omit',referrerPolicy:'no-referrer',redirect:'follow'});if(!r.ok||!gifURL(r.url||url)||!/^image\/gif(?:;|$)/i.test(r.headers.get('content-type')||''))throw Error('That GIF could not be imported. Save the GIF to Photos or Files and upload it instead.');if(Number(r.headers.get('content-length'))>MAX)throw Error('GIF is larger than 10 MB.');let b;if(r.body?.getReader){const reader=r.body.getReader(),chunks=[];let size=0;try{for(;;){const part=await reader.read();if(part.done)break;size+=part.value.byteLength;if(size>MAX){await reader.cancel();throw Error('GIF is larger than 10 MB.')}chunks.push(part.value)}}finally{reader.releaseLock()}b=new Blob(chunks,{type:'image/gif'})}else b=await r.blob();if(b.size>MAX)throw Error('GIF is larger than 10 MB.');return new File([b],'keyboard.gif',{type:'image/gif'});}
async function prepareFile(file,preparePhoto){if(!file)throw Error('Choose a picture or GIF first.');let mime=String(file.type||'').split(';')[0].toLowerCase();if(!mime&&/\.gif$/i.test(file.name||''))mime='image/gif';if(mime==='image/gif'){
 if(file.size>MAX)throw Error('GIF is larger than 10 MB.');const header=new TextDecoder().decode(await file.slice(0,6).arrayBuffer());if(!/^GIF8[79]a$/.test(header))throw Error('This file is not a valid GIF.');return {file,kind:'image',mime,ext:'gif'};
 }
 if(mime.startsWith('image/')){file=await preparePhoto(file);mime=String(file.type||'').split(';')[0].toLowerCase();}
 const ext=formats[mime];if(!ext)throw Error('Choose a supported photo, GIF, video or audio file.');if(file.size>MAX)throw Error('Maximum attachment size is 10 MB.');return {file,kind:mime.split('/')[0],mime,ext};}
return Object.freeze({MAX,parseMessage,mediaLabel,messageSummary,updateContext,displayContext,linkBody,mediaBody,moodOption,reactionIdeas,clipboardFile,gifURL,fetchGif,prepareFile});
});
