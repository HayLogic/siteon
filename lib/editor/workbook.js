import { blockFields, blockTitles, fieldError } from "./fields.js";

const instructionName="Հրահանգներ";
const firstDataRow=3;
const maxRows=40;
const excluded=new Set(["image","image_list"]);
const sheetTitles={services:"Ծառայություններ",faq:"ՀՏՀ",contacts:"Կոնտակտներ"};

function sections(blocks,schema) {
  const names=new Map();
  const order=type=>schema.findIndex(definition=>definition.type===(type==="contact"?"contacts":type));
  return [...blocks].sort((a,b)=>order(a.type)-order(b.type) || String(a.id).localeCompare(String(b.id))).map(block=>{
    const type=block.type==="contact"?"contacts":block.type;
    const title=sheetTitles[type] || blockTitles[type] || type;
    const count=(names.get(title) || 0)+1;
    names.set(title,count);
    const name=count===1?title:`${title} (${count})`;
    const fields=blockFields(schema,type).filter(field=>!excluded.has(field.type));
    const columns=fields.flatMap(field=>field.type==="repeatable"
      ? field.fields.filter(child=>!excluded.has(child.type)).map(child=>({field:child,list:field.key}))
      : [{field}]);
    return {name,block,fields,columns};
  }).filter(section=>section.columns.length);
}

function example(field) {
  return ({phone:"+37400123456",email:"info@example.com",url:"https://example.com",
    price:"5000",time:"10:00",toggle:"Ոչ"})[field.type] ??
    ({hours:"Երկ–Ուրբ՝ 10:00–20:00",telegram:"example_company"})[field.key] ??
    `Օրինակ՝ ${field.label.toLowerCase()}`;
}

export function workbookSheets(blocks,schema) {
  const instructionRows=[
    ["Բաժին","Ինչպես լրացնել"],
    ["Սկիզբ","Լրացրեք 3-րդ տողից։ Մոխրագույն 2-րդ տողը միայն օրինակ է։ Մի փոխեք թերթերի անունները կամ վերնագրերը։"],
    ["Դաշտեր","Բաժնի ընդհանուր դաշտերը լրացրեք միայն 3-րդ տողում։ Դատարկ դաշտերը չեն փոխի առկա արժեքները։"],
    ["Ցանկեր","Յուրաքանչյուր ծառայությունը, հարցը կամ կարծիքը լրացրեք առանձին տողով։ Լրացված ցանկը կփոխարինի ամբողջ առկա ցանկը (մինչև 40 տող)։"],
    ["Այո / ոչ","Նշիչների համար գրեք «Այո» կամ «Ոչ»։ Օգտագործեք միայն իրական կարծիքներ՝ աղբյուրի հղումով։"],
    ["Լուսանկարներ","Լուսանկարները վերբեռնեք առանձին՝ խմբագրման ձևում։"],
    ["Լոգո","Լոգոն վերբեռնեք առանձին՝ խմբագրման ձևի «Լոգո» բաժնում։"],
    ["Պահպանում","Վերբեռնելուց հետո ստուգեք փոփոխությունները և հաստատեք սևագրի լրացումը։ Կայքը չի հրապարակվի։"],
  ];
  const instructions={
    sheet:instructionName,columns:[{width:23},{width:90}],
    data:instructionRows.map((row,index)=>row.map(value=>({
      value,fontWeight:index===0?"bold":undefined,wrap:true,height:index===0?undefined:33,
    }))),
  };
  const sheets=sections(blocks,schema).map(({name,columns})=>({
    sheet:name,stickyRowsCount:2,columns:columns.map(()=>({width:27})),
    data:[
      columns.map(({field})=>({value:field.label,fontWeight:"bold"})),
      columns.map(({field})=>({value:example(field),backgroundColor:"#ededed",color:"#575757",fontStyle:"italic"})),
      ...Array.from({length:columns.some(column=>column.list)?maxRows:1},()=>
        columns.map(()=>({value:"",type:String,format:"@"}))),
    ],
  }));
  return [instructions,...sheets];
}

function cellValue(field,value) {
  if (field.type==="toggle") {
    if (typeof value==="boolean") return {value};
    const text=typeof value==="string"?value.trim().toLowerCase():"";
    if (["այո","yes","true","1"].includes(text) || value===1) return {value:true};
    if (["ոչ","no","false","0"].includes(text) || value===0) return {value:false};
    return {error:"Գրեք «Այո» կամ «Ոչ»։"};
  }
  if (typeof value==="number" && ["phone","price"].includes(field.type)) value=String(value);
  if (typeof value!=="string") return {error:"Մուտքագրեք վավեր տեքստ կամ թիվ։"};
  const text=field.type==="textarea"?value:value.trim();
  return {value:text,error:fieldError(field,text)};
}

const filled=value=>value!=null && (typeof value!=="string" || value.trim()!=="");

export function readWorkbook(workbook,blocks,schema) {
  const definitions=sections(blocks,schema);
  const errors=[];
  const changes=[];
  const updated=new Map();
  const report=(sheet,row,message)=>errors.push({sheet,row,message});
  const sheets=new Map(workbook.map(({sheet,data})=>[sheet,data]));
  for (const name of sheets.keys()) {
    if (name!==instructionName && !definitions.some(section=>section.name===name)) {
      report(name,1,"Այս թերթը չկա կայքի ձևանմուշում։");
    }
  }
  for (const {name,block,fields,columns} of definitions) {
    const rows=sheets.get(name);
    if (!rows?.length || rows.some(row=>row.slice(columns.length).some(filled)) ||
      columns.some(({field},index)=>rows[0][index]!==field.label)) {
      report(name,1,"Թերթը կամ սյունակների վերնագրերը չեն համապատասխանում ձևանմուշին։");
      continue;
    }
    if (rows.length>=firstDataRow+maxRows) {
      report(name,firstDataRow+maxRows,"Թույլատրվում է մինչև 40 լրացված տող։");
      continue;
    }
    const lists=new Map(fields.filter(field=>field.type==="repeatable").map(field=>[field.key,[]]));
    const patch={};
    for (let n=firstDataRow;n<=rows.length;n++) {
      const row=rows[n-1];
      const rowItems=new Map();
      for (const [index,{field,list}] of columns.entries()) {
        const input=row[index];
        if (!filled(input)) continue;
        if (!list && n!==firstDataRow) {
          report(name,n,`${field.label} — լրացրեք միայն 3-րդ տողում։`);
          continue;
        }
        if (list && !rowItems.has(list)) rowItems.set(list,{});
        const parsed=cellValue(field,input);
        if (parsed.error) report(name,n,`${field.label} — ${parsed.error}`);
        if (parsed.value!==undefined) (list ? rowItems.get(list) : patch)[field.key]=parsed.value;
      }
      for (const [key,item] of rowItems) {
        for (const {field,list} of columns) {
          if (list!==key || Object.hasOwn(item,field.key)) continue;
          const error=fieldError(field,undefined);
          if (error) report(name,n,`${field.label} — ${error}`);
        }
        lists.get(key).push(item);
      }
    }
    for (const [key,items] of lists) {
      if (items.length) patch[key]=items;
    }
    const changed=fields.filter(field=>Object.hasOwn(patch,field.key) &&
      JSON.stringify(patch[field.key])!==JSON.stringify(block.content[field.key]));
    if (changed.length) {
      changes.push({sheet:name,fields:changed.map(field=>({...field,before:block.content[field.key],after:patch[field.key]}))});
      updated.set(block.id,{...block,content:{...block.content,...patch}});
    }
  }
  return {errors,changes,blocks:blocks.map(block=>updated.get(block.id) || block)};
}
