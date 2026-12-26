export const defaults={
  tourism:["#f0f7fa","#e2eef3","#183c58","#b8d7e5","#17334a"],
  shop:["#faf5ed","#eee5d7","#523a2a","#ded0b7","#422d22"],
  beauty:["#f5f1ea","#eee7dc","#2f4a3a","#b9c5b2","#2f4a3a"],
  dental:["#f7f9fb","#edf2f6","#1f3a5f","#cfe0ee","#1f3a5f"],
  restaurant:["#f6efe6","#efe3d3","#5a1f2b","#d9b8a0","#5a1f2b"],
  auto:["#f3f4f5","#e6e8ea","#2b2f33","#e2702a","#2b2f33"],
  education:["#ffffff","#f4f6f8","#1e4d57","#f3e3a8","#1e4d57"],
};

export const paletteGroups=[
  {key:"warm",label:"Տաք և մեղմ",palettes:{
    cream:{label:"Կրեմ և կանաչ",colors:defaults.beauty},
    rose:{label:"Փոշոտ վարդագույն",colors:["#faf2f3","#f1e3e7","#623345","#dec0cb","#482733"]},
    terra:{label:"Տերակոտա",colors:["#faf1e9","#f3e2d6","#7b3c2b","#ddb29a","#582b21"]},
    honey:{label:"Մեղր և շագանակագույն",colors:["#fff7e8","#f3e4c9","#68421e","#e8c384","#482d16"]},
    peach:{label:"Դեղձ",colors:["#fff6ee","#f8e7dc","#773f32","#f2c6ae","#482922"]},
    sand:{label:"Ավազագույն",colors:["#faf6ed","#eee7d9","#51412d","#d8c6a5","#3e3221"]},
  }},
  {key:"cool",label:"Սառը և մաքուր",palettes:{
    sea:{label:"Ծովային կապույտ",colors:["#f0f7fa","#e2eef3","#183c58","#b8d7e5","#17334a"]},
    sky:{label:"Երկնագույն",colors:["#f2f8ff","#e1edfb","#224e7a","#bad8f6","#1b3d59"]},
    mint:{label:"Անանուխ",colors:["#f1faf6","#e0f0e8","#245747","#bce3cf","#193e34"]},
    lavender:{label:"Լավանդա",colors:["#f8f4fb","#ede4f4","#503a68","#d8c8e9","#392849"]},
    steel:{label:"Պողպատագույն",colors:["#f1f5f8","#e1e7ed","#344e62","#bdcbd7","#253746"]},
    mono:{label:"Սպիտակ և սև",colors:["#ffffff","#f1f1f1","#222222","#d4d4d4","#1b1b1b"]},
  }},
  {key:"dark",label:"Մուգ և էլեգանտ",palettes:{
    gold:{label:"Սև և ոսկեգույն",colors:["#1e1b18","#2b251e","#46351c","#d7ba79","#f9eed4"]},
    brass:{label:"Մուգ կանաչ և արույր",colors:["#18251f","#24342b","#355843","#d2b580","#f7ebd4"]},
    graphite:{label:"Գրաֆիտ",colors:["#202427","#2c3136","#414951","#bec7cd","#f4f5f6"]},
    wine:{label:"Գինեգույն",colors:["#281c23","#38252f","#5e3147","#cba5b8","#f7e9ef"]},
    midnight:{label:"Գիշերային կապույտ",colors:["#171f32","#212b43","#324978","#aabce1","#f1f3fa"]},
    chocolate:{label:"Շոկոլադ",colors:["#2a201b","#362a24","#60402f","#c6a184","#faeee6"]},
  }},
  {key:"bright",label:"Վառ և ժամանակակից",palettes:{
    coral:{label:"Կորալ",colors:["#fff4f2","#f9e4e0","#983b43","#edb4b1","#50252b"]},
    orange:{label:"Նարնջագույն",colors:["#fff6ec","#f7e5d3","#8b3d16","#f4bc89","#552915"]},
    purple:{label:"Մանուշակագույն",colors:["#faf4ff","#efe1fb","#603284","#dac1ef","#402259"]},
    cobalt:{label:"Կոբալտ",colors:["#f2f5ff","#e2e9ff","#2344a0","#b2c6fc","#182c6b"]},
    emerald:{label:"Զմրուխտ",colors:["#effbf5","#dff3e7","#14573d","#a8dfc3","#184231"]},
    mustard:{label:"Մանանեխ",colors:["#fff9e6","#f6eccd","#695016","#eed177","#4b3713"]},
  }},
];

export const palettes={
  olive:{label:"Մոխրագույն և ձիթապտղագույն",colors:["#f2f3ee","#e5e7df","#444b2c","#c4c9aa","#353a25"]},
  ...Object.assign({},...paletteGroups.map(group=>group.palettes)),
};
