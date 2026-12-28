import re, json, pathlib, unicodedata, csv, zipfile, io, statistics, math
from collections import defaultdict, Counter
def load(name):
 return json.loads((t/name).read_text('utf8'))
def save(name,o):
 (t/name).write_text(json.dumps(o,ensure_ascii=False,separators=(',',':')),'utf8')
"""Rebuild the offline release and Completionist index from the original catalog.
Run with Python 3.10+ and a scratch directory as the first argument. Source URLs
are in library-sources.json. Pass --download to fetch missing data files once.
No user save or API credentials are used. Do not run in the site directory.
"""
import sys, urllib.request
root=pathlib.Path(__file__).resolve().parents[1]
t=pathlib.Path(sys.argv[1]).resolve()
if t.is_relative_to(root): raise ValueError("Choose a scratch folder outside the website")
t.mkdir(parents=True,exist_ok=True)
sources=json.loads((root/'tools/library-sources.json').read_text('utf8'))
if '--download' in sys.argv:
 for fname,url in sources.items():
  if not (t/fname).exists():
   with urllib.request.urlopen(url,timeout=120) as response:
    raw=response.read()
   if fname.endswith('.zip') and not raw.startswith(b'PK'):raise ValueError('Download the Kaggle snapshot manually: '+url)
   (t/fname).write_bytes(raw)
for fname in sources:
 if not (t/fname).exists(): raise FileNotFoundError(fname)
html=(root/'index.html').read_text('utf8')
rows=json.loads(re.search(r'<script id="catalog"[^>]*>(.+?)</script>',html)[1])
aliases=json.loads(re.search(r'var ALIAS = (.*);',html)[1])
def key(row):return row[1]+'|'+row[0]
def norm(s):
 s=unicodedata.normalize('NFKD',s.lower()).encode('ascii','ignore').decode()
 s=re.sub(r', (?:the|a|an)(?= - |$)',' ',s)
 s=re.sub(r'^(the|a|an)\s+','',s)
 return re.sub(r'[^a-z0-9]+','',s.replace('&',' and '))
def splitraw(s):
 return re.split(r' \((?:USA|Japan|Europe|World|UK|Asia|Canada|Korea|Germany|France|Spain|Australia|Netherlands|Italy|Brazil|India|Taiwan|Hong Kong|United Kingdom|Scandinavia|Sweden|Mexico|Latin America|Ireland|Russia|Belgium|China|Denmark|Unknown|Portugal|South Africa|New Zealand|Finland|Poland|Norway|Greece)[,)]',s)[0]
badtag=re.compile(r"\((Unl|Pirate|Aftermarket|Homebrew|Hack|Proto|Beta|Sample|Demo|Preview|Kiosk|Test Program|Debug|Program|BIOS|Video|Promo Video|Coverdisc|Firmware|Update|Cheat Cartridge|DS Cheat Cartridge|Bonus Disc|Game Boy Camera|Tech Demo|Unlicensed|Prototype|Store Demo|Demo Disc|GameKey|Add-on|DLC|Virtual Console|ROM Hack|Bootleg|Unreleased|Not for Resale)(?:[ )-])",re.I)
data=defaultdict(list);titles=defaultdict(list)
for name in sources:
 if not name.endswith(".dat"):continue
 if not (t/name).exists():continue
 platform=re.sub('-(?:no-intro|redump|new-digital|new|homebrew|hacks|dat|digital).dat$','',name)
 for block in (t/name).read_text('utf-8-sig').split('\ngame (')[1:]:
  m=re.search(r'\n\s*name "([^"]+)"',block)
  if not m:continue
  raw=m[1]; base=splitraw(raw)
  bad=badtag.search(block)
  reason=('homebrew' if name.endswith('-homebrew.dat') else 'hack' if name.endswith('-hacks.dat') else bad[1].lower() if bad else '')
  rec=(raw,reason,name)
  data[(platform,raw.lower())].append(rec)
  titles[(platform,norm(base))].append(rec)
def assess(r):
 title,p,_,__,tag,*other=r
 raw=other[0] if other else title
 exact=data.get((p,(raw+' '+tag).lower()),[])
 names=titles.get((p,norm(raw)),[])
 if exact:hits=exact
 else:
  region=tag.split(')')[0]+')'
  hits=[x for x in names if region in x[0]]
 if not hits:return 'missing'
 clean=[x for x in hits if not x[1]]
 if not clean:return Counter(x[1] for x in hits).most_common(1)[0][0]
 if exact:return 'exact'
 return 'regional'
status=[assess(r) for r in rows]
# Alternate regional DAT names manually checked against the platform sets.
exclusions={}
non_games={
 '3ds|KORG DSN 12','3ds|KORG M01D','3ds|Smash Controller',
 '3ds|Mario & Sonic at the London 2012 Olympic Games: Virtual Card Album',
 'game-boy-advance|e-Reader',
 'game-boy-advance|Pocket Monsters Diamond: Pocket Monsters Pearl: Manaphy Present Campaign Senyou Cartridge',
 'genesis|Blockbuster World Video Game Championship II',
 'psp|Firmware 3.73','psp|Game Sharing Server Disc',
 'snes|Controller Test Cassette','snes|Hori GameCube Controller Test',
 'snes|SNSP Aging Ver 1.02','snes|Super Famicom Aging Program Ver. 1.00',
 'wii-u|Rayman Legends Challenges App',
}
for i,(r,v) in enumerate(zip(rows,status)):
 title,p,year,genre,tag,*other=r
 if v=='missing':
  raw=other[0] if other else title
  opts=[raw,raw.replace('Einhaender','Einhander').replace('Goeran','Goran').replace('Maekinen','Makinen').replace('Muenchen','Munchen').replace('Boese','Bose'),re.sub('^(EA Sports |Nickelodeon |Disney )','',title)]
  if title.startswith('FIFA:') and p=='ps1':opts+=['FIFA Road to World Cup 98']
  if title=='XI':opts+=['XI [sai]']
  if title.startswith('2in1 Horses 3D'):opts.append('2in1 - My Riding Stables 3D - Rivals in the Saddle + Jumping for the Team 3D' if 'Vol.2' in title else '2in1 - My Riding Stables 3D - Jumping for the Team + My Western Horse 3D' if 'Vol.3' in title else '2in1 - My Foal 3D + My Riding Stables 3D - Rivals in the Saddle')
  if title=='TNT Racers - Nitro Machines Edition':opts+=['TNT Racers']
  if title=='Transformers: Prime':opts+=['Transformers Prime - The Game']
  if any(not src[1] for opt in opts for src in titles[p,norm(opt)]):v='regional'
 if p=='wii-u' and title=='OlliOlli' and any(not x[1] for x in titles[p,'olliolli']):v='regional'
 if key(r)=='ds|Jungle School':v='regional' # ESRB 27779 and SpotGG DS PAL release
 if v not in ('exact','regional'):
  exclusions[i]=v
 if re.search(r"^(?:Nintendo Video|SCEE Catalogue Video.*|GBA Jukebox|Sewing Machine Operation Software|Dot Hack G\.U\..+Terminal Disc|NintendoAge Halloween 2009|Chat-A-Lot|Monster Hunter 3 Ultimate Data Transfer Program|Nintendo 3DS Guide: Louvre|Poke Transporter|Pokedex.*|Pokémon Bank|Nintendo Letter Box|Nintendo DSi \+ Internet|Nintendo Fan Network|Nintendo DSi Metronome|Berlitz: English Dictionary|Korg M01 Music Workstation|InfoGenius Productivity Pak.*|Passport to\.\.\..*|EyeToy: Chat.*|Game Boy Player.*|MONSTER HUNTER 3 ULTIMATE Packet Relay.*|Animal Crossing Plaza|PSP Go (?:Promotion|Bonus).*|Max Drive|Wii U Transfer Tool|Kane & Lynch: Dead Men|Star Fox Zero - The Battle Begins|WUAP|Monster Hunter 3DS|Netflix|Pokémon Radar|YouTube|Nintendo Zone|Pokédex.*|amiibo (?:Touch & Play|tap):.*|Flipnote Studio.*|PictoChat|Game Boy Advance Video.*|Game Boy Color Test Cartridge|Wii U Chat|Swapnote|Nintendo eShop|Nintendo DSi Browser|Nintendo 3DS Sound|Nintendo Network.*)$",title,re.I) or re.search(r'\((Sneak Preview|Bonus PlayStation Disc|Promo|Trailer|Kiosk|Demo|Sample|Aftermarket|Unl|Proto)',tag,re.I):
  exclusions[i]='utility / promo'
 if p=='wii-u' and title in ['Archery','A.C.E.','Cubit The Hardcore Platformer Robot HD','Cycle of Eternity: Space Anomaly',"LEGO Marvel's Avengers","Letter Quest Grimm's Journey Remastered","Minecraft: Story Mode - The Complete Adventure","Minecraft: Super Mario Edition","Preston Sterling and the Legend of Excalibur","Tank! Tank! Tank! DL","Tekken Tag Tournament 2","Wicked Monsters Blast! HD PLUS","XType+","ZaciSa: Defense of the Crayon Dimensions!"]:exclusions[i]='alternate listing'
 if p=='3ds' and title=='Riding Stables 3D':exclusions[i]='alternate listing'
 if p=='nes' and title=='Kira Kira Star Night DX: Tournament Edition':exclusions[i]='aftermarket'
 if re.search(r'^(?:PlayStation Programmer Tool:|Nintendo Countdown Calendar|Nintendo MP3 Player|Game Boy Player Start-up Disc|Nintendo DSi Instrument|Nintendo DSi Calculator|Pok.mon Dream Radar Data|MONSTER HUNTER 3 ULTIMATE Packet Relay|Nintendo DSi Clock|Personal Trainer: Cooking|SpotPass TV|Nintendo 3DS Transfer Tool|Animal Crossing Clock|Mario Calculator|Mario Clock|Mario vs\. Donkey Kong: Minis March Again! Demo|Tetris Party Demo|PSP System|Mii Channel|Wii Speak|Cooking Guide:|Gardening Guide:|MySims Camera|Photo Clock|Rhythm Core Alpha|Wii U Electronic Manual|DS Download|KORG DS-|Rytmik|Music on: (?:Electric Guitar|Acoustic Guitar|Retro Keyboard|Electronic Keyboard)|MAGIX Music Maker|Nintendo Letter Box|Wii Street U|Nintendo Show 3D|Nintendo DSi Sound|Face Training:|Mario Party-e Cards)',title,re.I):exclusions[i]='utility / promo'
 if p=='genesis' and title=='Bomber':exclusions[i]='aftermarket'
 if key(r) in non_games:exclusions[i]='utility / promo'
 status[i]=v
save('status.json',status)
save('exclude.json',exclusions)
print(Counter(exclusions.values()))
print('unverified',[(key(rows[i]),rows[i][4]) for i,v in exclusions.items() if v=='missing'])
def readset(yr):
 z=zipfile.ZipFile(t/(yr+'.zip'))
 yield from csv.DictReader(io.TextIOWrapper(z.open(z.namelist()[0]),encoding='utf-8-sig'))

platforms={'nes':'NES','snes':'Super Nintendo','n64':'Nintendo 64','gamecube':'Nintendo GameCube','wii':'Wii','wiiware':'Wii','wii-u':'Wii U','game-boy':'Game Boy','game-boy-color':'Game Boy Color','game-boy-advance':'Game Boy Advance','ds':'Nintendo DS','dsiware':'Nintendo DS','3ds':'Nintendo 3DS','ps1':'PlayStation','ps2':'PlayStation 2','psp':'PlayStation Portable','genesis':'Sega Mega Drive/Genesis'}
def extract():
 records={}
 alias={}
 for r in readset('2026'):
  if r['type'] not in ('game','multi','compil','sports','omit') or not r['name']:continue
  plat=r['platform'].split(', ')
  if not set(plat)&set(platforms.values()):continue
  h=float(r['completionist'] or 0)
  if h>0 and not int(r['completionist_polled'] or 0):h=0
  records[int(r['id'])]=[r['name'],plat,h,int(r['completionist_polled'] or 0),float(r['main_story'] or 0),float(r['main_plus_sides'] or 0),int(r['release_year'] or 0),r['genres'],26]
 for r in readset('2025'):
  if not r['game_game_id'] or not r['game_game_name'] or r['game_game_type'] not in ('game','multi','compil','sports','omit'):continue
  gid=int(r['game_game_id'])
  plat=r['game_profile_platform'].split(', ')
  if not set(plat)&set(platforms.values()):continue
  alias[gid]=r["game_game_alias"]
  h=float(r['game_comp_100'] or 0)
  count=int(float(r['game_comp_100_count'] or 0))
  if gid in records and (records[gid][2] or not (h>0 and count)):continue
  if not count:h=0
  records[gid]=[r['game_game_name'],plat,round(h/3600,2),count,round(float(r['game_comp_main'] or 0)/3600,2),round(float(r['game_comp_plus'] or 0)/3600,2),int(r['game_release_world'][:4] or 0) if r['game_release_world'][:4].isdigit() else 0,r['game_profile_genre'],25]
 save('records.json',records)
 save('hltbalias.json',alias)
extract()

records={int(k):v for k,v in load('records.json').items()}
alt=load('hltbalias.json')
exclusions={int(k):v for k,v in load('exclude.json').items()}
official=[r for i,r in enumerate(rows) if i not in exclusions]
article=r'\b(the|a|an)\b'
def ln(s):
 s=re.sub(r' \((?:Nintendo )?(?:NES|SNES|Genesis|PlayStation|Nintendo DS|DS|3DS|PSP|Wii|Wii U|Game Boy Advance|Game Boy Color|Game Boy|Nintendo 64|GameCube|PS1|PS2|GBA|N64)\)$','',s,flags=re.I)
 s=re.sub(r'(?<=\b)dot hack\b','.hack',s,flags=re.I)
 s=re.sub(r'[’‘]s\b',"'s",s)
 s=re.sub(r"\b(?:Pok[eé]mon)(?:\s*[:-]\s*|\s+)(.+?)\s+Version$",r"Pokemon \1",s,flags=re.I)
 s=re.sub(r'Pok[eé]mon','Pokemon',s,flags=re.I)
 return norm(s.replace('+',' plus '))
def loose(s):
 s=s.lower()
 s=re.sub(r'^(?:disney(?:\'s)?|nickelodeon|dreamworks(?: animation)?|ea sports|nintendo presents|tom clancy\'s|activision presents|lucasarts|disney[- /]+pixar(?:\'s)?|konami|sega presents|marvel(?:\'s)?)\s*[: -]*','',s)
 s=re.sub(r"^(.+?), (the|a|an)(?= |$|:)",r"\1",s)
 s=re.sub(r"^(?:the|a|an)\s+",'',s)
 s=re.sub(r"\bthe\b|['’]s\b","",s)
 s=re.sub(r"\b(?:iii|ii|iv|v|vi|vii|viii|ix|x|xi|xii|xiii)\b",lambda m:str(['i','ii','iii','iv','v','vi','vii','viii','ix','x','xi','xii','xiii'].index(m.group())+1),s)
 return ln(s)
direct=defaultdict(set);secondary=defaultdict(set);aka=defaultdict(set)
for gid,g in records.items():
 for plat in g[1]:
  if plat not in platforms.values():continue
  direct[plat,ln(g[0])].add(gid)
  secondary[plat,loose(g[0])].add(gid)
  if alt.get(str(gid)):
   for name in re.split(r'(?:,\s+|\s+\|\s+|; )',alt[str(gid)]):
    if len(ln(name))>4:aka[plat,ln(name)].add(gid)
othernames=defaultdict(list)
for source,dest in aliases.items():othernames[dest].append(source.split('|',1)[1])
def match(row):
 title,p,year,genre,*_=row
 plat=platforms[p]
 names=[title]+([row[5]] if len(row)>5 else [])+othernames[key(row)]
 if p=='game-boy-advance' and re.match(r'^(Classic NES Series|Famicom Mini \d+|NES Classics): ',title):
  names.append(title.split(': ',1)[1])
 for fn,dictionary,kind in [(ln,direct,'title'),(loose,secondary,'spelling'),(ln,aka,'alias')]:
  for name in names:
   code=fn(name)
   if not code or kind!='title' and len(code)<4:continue
   ids=dictionary.get((plat,code),set())
   if len(ids)>1 and year:ids={i for i in ids if abs(records[i][6]-year)<=1}
   if len(ids)==1:
    gid=next(iter(ids))
    if kind!='title' and year and records[gid][6] and abs(records[gid][6]-year)>3:continue
    return gid,kind
 return None,'missing'
matches={key(r):match(r) for r in official}

# Combined-edition HLTB entries and North American release names.
editions={13937:['Pokemon X','Pokemon Y'],37220:['Pokemon Sun','Pokemon Moon'],46323:['Pokemon Ultra Sun','Pokemon Ultra Moon'],21324:['Pokemon Alpha Sapphire','Pokemon Omega Ruby'],7140:['Pokemon Black Version','Pokemon White Version'],7141:['Pokemon White Version 2','Pokemon Black Version 2'],7148:['Pokemon Diamond Version','Pokemon Pearl Version'],7153:['Pokemon HeartGold Version','Pokemon SoulSilver Version'],7155:['Pokemon Mystery Dungeon Blue Rescue Team','Pokemon Mystery Dungeon Red Rescue Team'],7157:['Pokemon Mystery Dungeon Explorers of Darkness','Pokemon Mystery Dungeon Explorers of Time'],7151:['Pokemon FireRed Version','Pokemon LeafGreen Version'],7152:['Pokemon Gold Version','Pokemon Silver Version'],7170:['Pokemon Ruby Version','Pokemon Sapphire Version'],7182:['Pokemon Yellow Version Special Pikachu Edition'],3504:['Final Fantasy IV Complete Collection Final Fantasy & The After Years','Final Fantasy IV Complete Collection Final Fantasy IV & The After Years'],7717:['Resident Evil Archives Resident Evil']}
edition_ids={
 'ds|Donkey Kong: Jungle Climber':2648,
 'ds|Dragon Quest: The Chapters of the Chosen':2839,
 'ds|Dragon Quest: The Hand of the Heavenly Bride':2822,
 'game-boy-advance|Castlevania':1578,
 'game-boy-advance|Donkey Kong Country 2':2687,
 'game-boy-advance|Donkey Kong Country 3':2688,
 'game-boy-advance|Mario Power Tennis':5659,
 'game-boy-advance|Super Mario Advance 3: Yoshi\'s Island':11442,
 'game-boy-advance|Super Mario Ball':5652,
 'genesis|Sonic 3':8790,
 'genesis|Sonic & Knuckles + Sonic 3':8743,
 'genesis|Sonic & Knuckles + Sonic The Hedgehog 3':8743,
 'n64|Mega Man 64':5832,
 'nes|Donkey Kong Jr. no Sansuu Asobi':2693,
 'nes|Super Mario USA':9372,
 'ps1|Final Fantasy Anthology: European Edition: Final Fantasy IV':3499,
 'ps1|Final Fantasy Anthology: European Edition: Final Fantasy V':3516,
 'ps1|Final Fantasy Anthology: Final Fantasy V':3516,
 'ps1|Final Fantasy Anthology: Final Fantasy VI':3519,
 'ps1|Final Fantasy Chronicles: Chrono Trigger':1705,
 'ps1|Final Fantasy Chronicles: Final Fantasy IV':3499,
 'ps1|Final Fantasy Origins: Final Fantasy':3480,
 'ps1|Final Fantasy Origins: Final Fantasy II':3495,
 'ps2|Castlevania':1585,
 'ps2|Dragon Quest: The Journey of the Cursed King':2824,
 'ps2|Final Fantasy X International':3525,
 'psp|Final Fantasy: 20th Anniversary Edition':3480,
 'snes|Mario to Wario':14960,
 'wii|Sonic to Ankoku no Kishi':8752,
 'wiiware|Sonic the Hedgehog 4: Episode I':8791,
 'wiiware|Dr. Mario & Germ Buster':2743,
}
for r in official:
 p=r[1];title=r[0];g=edition_ids.get(key(r))
 for gid,names in editions.items():
  if norm(title) in map(norm,names):g=gid
 if p=='snes' and title=='Final Fantasy II':g=3499
 if p=='snes' and title=='Final Fantasy III':g=3519
 if p=='ds' and title=='Final Fantasy IV':g=3500
 mb=re.match(r'Mega Man:? Battle Network ([3-6]):',title)
 sf=re.match(r'Mega Man Star Force(?: ([23]))?:',title)
 if mb:g=5819+int(mb[1])
 if sf:g=5837+int(sf[1] or 1)
 if g and platforms[p] in records[g][1]:matches[key(r)]=(g,'edition')

# Only use actual reported Completionist times as reference observations.
# Use robust group statistics, so single extreme submissions do not set fallback prices.
def group_keys(r):
 platform,genre=r[1],r[3]
 if genre:yield ('system+genre',platform,genre)
 yield ('system',platform)
 if genre:yield ('genre',genre)
 yield ('all',)
samples=defaultdict(list)
for r in official:
 gid,_=matches[key(r)]
 if not gid:continue
 title,plats,h,n,main,extra,*_=records[gid]
 if h<=0 or n<2:continue
 for group in group_keys(r):
  samples[group,0].append(h)
  if extra>0:samples[group,1].append(max(1,h/extra))
  if main>0:samples[group,2].append(max(1,h/main))
medians={k:statistics.median(values) for k,values in samples.items() if len(values)>=12}
def estimate(row,main,extra):
 for mode,base in [(1,extra),(2,main),(0,1)]:
  if base<=0:continue
  for group in group_keys(row):
   if (group,mode) in medians:
    h=round(base*medians[group,mode]*4)/4
    return max(h,.25),['median','extras','story'][mode],group[0]
 raise ValueError(row)
evidence={key(r):v for r,v in zip(rows,status)}
evidence['ds|Jungle School']='esrb'
result={}
for r in official:
 k=key(r);gid,method=matches[k]
 name,plats,h,n,main,extra,year,genres,snapshot=records[gid] if gid else ['',[],0,0,0,0,None,'',0]
 if not h:
  h,kind,group=estimate(r,main,extra)
 else:kind,group='completionist',''
 assert math.isfinite(h) and h>0
 result[k]=[h,gid or 0,n if kind=='completionist' else 0,snapshot,kind,method,group,evidence[k]]
assert len(result)==len(official)
hidden={key(rows[i]):reason for i,reason in exclusions.items()}
stats=Counter(v[4] for v in result.values())
print('Included',len(result),'Excluded',len(hidden),'Time sources',stats,'HLTB match',sum(bool(v[1]) for v in result.values()))
print('snapshot counts',Counter(v[3] for v in result.values() if v[4]=='completionist'))
data={'games':result,'excluded':hidden}
output='// Generated by tools/build-library.py. Key = platform|title. Values = hours, HLTB ID, Completionist polls, snapshot year, time basis, title match, estimate cohort, release evidence.\nconst ReleaseData = '+json.dumps(data,ensure_ascii=False,separators=(',',':')).replace('],','],\n')+';\nif (typeof module !== "undefined") module.exports = ReleaseData;\n'
(root/'release-data.js').write_text(output,'utf8')
