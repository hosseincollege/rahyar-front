1:"$Sreact.fragment"
2:I[79520,["/_next/static/chunks/3_-620v0l1-ke.js","/_next/static/chunks/1las5s4oo93r4.js","/_next/static/chunks/3j9ky570efn1n.js"],""]
4:I[32897,["/_next/static/chunks/3_-620v0l1-ke.js","/_next/static/chunks/1las5s4oo93r4.js","/_next/static/chunks/3j9ky570efn1n.js"],"ThemeProvider"]
5:I[35878,["/_next/static/chunks/3_-620v0l1-ke.js","/_next/static/chunks/1las5s4oo93r4.js","/_next/static/chunks/3j9ky570efn1n.js"],"PreferencesProvider"]
6:I[49780,["/_next/static/chunks/3_-620v0l1-ke.js","/_next/static/chunks/1las5s4oo93r4.js","/_next/static/chunks/3j9ky570efn1n.js"],"VisitorPresenceTracker"]
7:I[39756,["/_next/static/chunks/3_-620v0l1-ke.js","/_next/static/chunks/1las5s4oo93r4.js","/_next/static/chunks/3j9ky570efn1n.js"],"default"]
8:I[37457,["/_next/static/chunks/3_-620v0l1-ke.js","/_next/static/chunks/1las5s4oo93r4.js","/_next/static/chunks/3j9ky570efn1n.js"],"default"]
11:I[68027,["/_next/static/chunks/3_-620v0l1-ke.js","/_next/static/chunks/1las5s4oo93r4.js","/_next/static/chunks/3j9ky570efn1n.js"],"default",1]
:HL["/_next/static/chunks/16e9d5pq722eh.css","style"]
:HL["/_next/static/chunks/0n8kzvw2z_6as.css","style"]
3:T764,(() => {
  try {
    const root = document.documentElement;
    const theme = localStorage.getItem('rahyar-theme') || localStorage.getItem('erp-theme') || 'system';
    const dark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    root.classList.remove('light', 'dark');
    root.classList.add(dark ? 'dark' : 'light');
    root.dataset.theme = theme;
    root.style.colorScheme = dark ? 'dark' : 'light';

    const defaults = dark ? {
      '--primary': '#3b82f6', '--background': '#171819', '--surface': '#222426',
      '--surface-elevated': '#282a2c', '--surface-muted': '#2a3038', '--surface-hover': '#333a43',
      '--card': '#222426', '--card-foreground': '#a8afb7', '--foreground': '#a8afb7',
      '--muted-foreground': '#929aa4', '--border': '#353c45', '--border-strong': '#48515c', '--input': '#3a424d',
    } : {
      '--primary': '#60a5fa', '--background': '#f1f1f1', '--surface': '#fafafa',
      '--surface-elevated': '#ffffff', '--surface-muted': '#eceff3', '--surface-hover': '#e6eaf0',
      '--card': '#fafafa', '--card-foreground': '#3f4b5c', '--foreground': '#3f4b5c',
      '--muted-foreground': '#687486', '--border': '#dce1e8', '--border-strong': '#cbd2dc', '--input': '#d6dde7',
    };
    for (const [property, value] of Object.entries(defaults)) root.style.setProperty(property, value);

    const cached = JSON.parse(localStorage.getItem('rahyar-public-branding-v1') || localStorage.getItem('erp-public-branding-v1') || 'null');
    const appearance = dark ? cached?.darkStyles : cached?.lightStyles;
    if (cached?.savedAt && Date.now() - cached.savedAt < 5 * 60 * 1000 && appearance && typeof appearance === 'object') {
      for (const [property, value] of Object.entries(appearance)) {
        if (typeof value === 'string') root.style.setProperty(property, value);
      }
    }
  } catch {}
})();0:{"P":null,"c":["","rahcom","daily-traffic"],"q":"","i":false,"f":[[["",{"children":["(workspace)",{"children":["rahcom",{"children":["daily-traffic",{"children":["__PAGE__",{}]}]}]}]},"$undefined","$undefined",16],[["$","$1","c",{"children":[[["$","link","0",{"rel":"stylesheet","href":"/_next/static/chunks/16e9d5pq722eh.css","precedence":"next","crossOrigin":"$undefined","nonce":"$undefined"}],["$","script","script-0",{"src":"/_next/static/chunks/3_-620v0l1-ke.js","async":true,"nonce":"$undefined"}],["$","script","script-1",{"src":"/_next/static/chunks/1las5s4oo93r4.js","async":true,"nonce":"$undefined"}],["$","script","script-2",{"src":"/_next/static/chunks/3j9ky570efn1n.js","async":true,"nonce":"$undefined"}]],["$","html",null,{"lang":"fa","dir":"rtl","suppressHydrationWarning":true,"children":["$","body",null,{"className":"font-sans antialiased h-screen overflow-hidden bg-[color:var(--background)] text-[color:var(--foreground)]","children":[["$","$L2",null,{"id":"appearance-bootstrap","strategy":"beforeInteractive","children":"$3"}],["$","$L4",null,{"children":["$","$L5",null,{"children":[["$","$L6",null,{}],["$","$L7",null,{"parallelRouterKey":"children","error":"$undefined","errorStyles":"$undefined","errorScripts":"$undefined","template":["$","$L8",null,{}],"templateStyles":"$undefined","templateScripts":"$undefined","notFound":[[["$","title",null,{"children":"404: This page could not be found."}],["$","div",null,{"style":{"fontFamily":"system-ui,\"Segoe UI\",Roboto,Helvetica,Arial,sans-serif,\"Apple Color Emoji\",\"Segoe UI Emoji\"","height":"100vh","textAlign":"center","display":"flex","flexDirection":"column","alignItems":"center","justifyContent":"center"},"children":["$","div",null,{"children":[["$","style",null,{"dangerouslySetInnerHTML":{"__html":"body{color:#000;background:#fff;margin:0}.next-error-h1{border-right:1px solid rgba(0,0,0,.3)}@media (prefers-color-scheme:dark){body{color:#fff;background:#000}.next-error-h1{border-right:1px solid rgba(255,255,255,.3)}}"}}],"$L9","$La"]}]}]],[]],"forbidden":"$undefined","unauthorized":"$undefined"}]]}]}]]}]}]]}],{"children":["$Lb",{"children":["$Lc",{"children":["$Ld",{"children":["$Le",{},null,false,null]},null,false,"$@f"]},null,false,null]},null,false,null]},null,false,null],"$L10",false]],"m":"$undefined","G":["$11",["$L12"]],"S":true,"h":null,"s":"$undefined","l":"$undefined","p":"$undefined","d":"$undefined","b":"52TSBPI0w1-CaHTAKajaJ"}
13:I[92825,["/_next/static/chunks/3_-620v0l1-ke.js","/_next/static/chunks/1las5s4oo93r4.js","/_next/static/chunks/3j9ky570efn1n.js"],"ClientSegmentRoot"]
14:I[93453,["/_next/static/chunks/3_-620v0l1-ke.js","/_next/static/chunks/1las5s4oo93r4.js","/_next/static/chunks/3j9ky570efn1n.js","/_next/static/chunks/2yr9rd0fnglxg.js","/_next/static/chunks/0-g3t1y5ymbeh.js","/_next/static/chunks/05dg1chaoiie_.js"],"default"]
16:I[51844,["/_next/static/chunks/3_-620v0l1-ke.js","/_next/static/chunks/1las5s4oo93r4.js","/_next/static/chunks/3j9ky570efn1n.js","/_next/static/chunks/2yr9rd0fnglxg.js","/_next/static/chunks/0-g3t1y5ymbeh.js","/_next/static/chunks/05dg1chaoiie_.js","/_next/static/chunks/08wzbs2fen_uq.js"],"RahcomProvinceGate"]
17:I[62049,["/_next/static/chunks/3_-620v0l1-ke.js","/_next/static/chunks/1las5s4oo93r4.js","/_next/static/chunks/3j9ky570efn1n.js","/_next/static/chunks/2yr9rd0fnglxg.js","/_next/static/chunks/0-g3t1y5ymbeh.js","/_next/static/chunks/05dg1chaoiie_.js","/_next/static/chunks/08wzbs2fen_uq.js","/_next/static/chunks/29ck_hqyuxtqq.js","/_next/static/chunks/3e2lwk0_hnqh2.js","/_next/static/chunks/3r2bj31lbmnw5.js"],"RahcomSectionPage"]
18:I[97367,["/_next/static/chunks/3_-620v0l1-ke.js","/_next/static/chunks/1las5s4oo93r4.js","/_next/static/chunks/3j9ky570efn1n.js"],"OutletBoundary"]
19:"$Sreact.suspense"
1c:I[97367,["/_next/static/chunks/3_-620v0l1-ke.js","/_next/static/chunks/1las5s4oo93r4.js","/_next/static/chunks/3j9ky570efn1n.js"],"ViewportBoundary"]
1e:I[97367,["/_next/static/chunks/3_-620v0l1-ke.js","/_next/static/chunks/1las5s4oo93r4.js","/_next/static/chunks/3j9ky570efn1n.js"],"MetadataBoundary"]
9:["$","h1",null,{"className":"next-error-h1","style":{"display":"inline-block","margin":"0 20px 0 0","padding":"0 23px 0 0","fontSize":24,"fontWeight":500,"verticalAlign":"top","lineHeight":"49px"},"children":404}]
a:["$","div",null,{"style":{"display":"inline-block"},"children":["$","h2",null,{"style":{"fontSize":14,"fontWeight":400,"lineHeight":"49px","margin":0},"children":"This page could not be found."}]}]
b:["$","$1","c",{"children":[[["$","script","script-0",{"src":"/_next/static/chunks/2yr9rd0fnglxg.js","async":true,"nonce":"$undefined"}],["$","script","script-1",{"src":"/_next/static/chunks/0-g3t1y5ymbeh.js","async":true,"nonce":"$undefined"}],["$","script","script-2",{"src":"/_next/static/chunks/05dg1chaoiie_.js","async":true,"nonce":"$undefined"}]],["$","$L13",null,{"Component":"$14","slots":{"children":["$","$L7",null,{"parallelRouterKey":"children","error":"$undefined","errorStyles":"$undefined","errorScripts":"$undefined","template":["$","$L8",null,{}],"templateStyles":"$undefined","templateScripts":"$undefined","notFound":[[["$","title",null,{"children":"404: This page could not be found."}],["$","div",null,{"style":"$0:f:0:1:0:props:children:1:props:children:props:children:1:props:children:props:children:1:props:notFound:0:1:props:style","children":["$","div",null,{"children":[["$","style",null,{"dangerouslySetInnerHTML":{"__html":"body{color:#000;background:#fff;margin:0}.next-error-h1{border-right:1px solid rgba(0,0,0,.3)}@media (prefers-color-scheme:dark){body{color:#fff;background:#000}.next-error-h1{border-right:1px solid rgba(255,255,255,.3)}}"}}],["$","h1",null,{"className":"next-error-h1","style":"$9:props:style","children":404}],["$","div",null,{"style":"$a:props:style","children":["$","h2",null,{"style":"$a:props:children:props:style","children":"This page could not be found."}]}]]}]}]],[]],"forbidden":"$undefined","unauthorized":"$undefined"}]},"serverProvidedParams":{"params":{},"promises":["$@15"]}}]]}]
c:["$","$1","c",{"children":[[["$","script","script-0",{"src":"/_next/static/chunks/08wzbs2fen_uq.js","async":true,"nonce":"$undefined"}]],["$","$L16",null,{"children":["$","$L7",null,{"parallelRouterKey":"children","error":"$undefined","errorStyles":"$undefined","errorScripts":"$undefined","template":["$","$L8",null,{}],"templateStyles":"$undefined","templateScripts":"$undefined","notFound":"$undefined","forbidden":"$undefined","unauthorized":"$undefined"}]}]]}]
d:["$","$1","c",{"children":[null,["$","$L7",null,{"parallelRouterKey":"children","error":"$undefined","errorStyles":"$undefined","errorScripts":"$undefined","template":["$","$L8",null,{}],"templateStyles":"$undefined","templateScripts":"$undefined","notFound":"$undefined","forbidden":"$undefined","unauthorized":"$undefined"}]]}]
e:["$","$1","c",{"children":[["$","$L17",null,{"section":"daily-traffic"}],[["$","link","0",{"rel":"stylesheet","href":"/_next/static/chunks/0n8kzvw2z_6as.css","precedence":"next","crossOrigin":"$undefined","nonce":"$undefined"}],["$","script","script-0",{"src":"/_next/static/chunks/29ck_hqyuxtqq.js","async":true,"nonce":"$undefined"}],["$","script","script-1",{"src":"/_next/static/chunks/3e2lwk0_hnqh2.js","async":true,"nonce":"$undefined"}],["$","script","script-2",{"src":"/_next/static/chunks/3r2bj31lbmnw5.js","async":true,"nonce":"$undefined"}]],["$","$L18",null,{"children":["$","$19",null,{"name":"Next.MetadataOutlet","children":"$@1a"}]}]]}]
1b:[]
f:"$W1b"
10:["$","$1","h",{"children":[null,["$","$L1c",null,{"children":"$L1d"}],["$","div",null,{"hidden":true,"children":["$","$L1e",null,{"children":["$","$19",null,{"name":"Next.Metadata","children":"$L1f"}]}]}],null]}]
12:["$","link","0",{"rel":"stylesheet","href":"/_next/static/chunks/16e9d5pq722eh.css","precedence":"next","crossOrigin":"$undefined","nonce":"$undefined"}]
15:"$b:props:children:1:props:serverProvidedParams:params"
1d:[["$","meta","0",{"charSet":"utf-8"}],["$","meta","1",{"name":"viewport","content":"width=device-width, initial-scale=1"}]]
20:I[27201,["/_next/static/chunks/3_-620v0l1-ke.js","/_next/static/chunks/1las5s4oo93r4.js","/_next/static/chunks/3j9ky570efn1n.js"],"IconMark"]
1a:null
1f:[["$","title","0",{"children":"Rahyar"}],["$","meta","1",{"name":"description","content":"سامانهٔ رهیار برای پایش سامانه‌های جاده‌ای و هماهنگی نگهداری"}],["$","link","2",{"rel":"icon","href":"/favicon.ico?favicon.31tgwmw909pdj.ico","sizes":"200x200","type":"image/x-icon"}],["$","link","3",{"rel":"icon","href":"/favicon.ico"}],["$","$L20","4",{}]]
