import assert from "node:assert/strict";
import { test } from "node:test";
import read from "read-excel-file/node";
import write from "write-excel-file/node";
import { readWorkbook, workbookSheets } from "./workbook.js";
import { schemaOpeningHours, workingHoursText } from "../tenant/hours.js";

const blocks=[
  {id:"services",type:"services",enabled:false,content:{title:"Նախորդ"}},
  {id:"hero",type:"hero",enabled:true,content:{title:"Նախորդ",image:{path:"photo.webp"}}},
  {id:"contacts",type:"contacts",enabled:true,content:{email:"previous@example.com"}},
];
const title={key:"title",label:"Վերնագիր",type:"text",required:true};
const schema=[
  {type:"hero",fields:[title,{key:"image",type:"image",label:"Լուսանկար"}]},
  {type:"contacts",fields:[
    {key:"email",type:"email",label:"Էլ․ փոստ"},
    {key:"hours",type:"textarea",label:"Աշխատանքային ժամեր"},
  ]},
  {type:"services",fields:[title,{key:"items",type:"repeatable",fields:[
    {key:"name",label:"Անուն",type:"text",required:true},
    {key:"price",label:"Գին",type:"price"},
  ]}]},
];

async function roundTrip(sheets) {
  return read(await write(sheets).toBuffer(),{trim:false});
}

test("Excel round trip skips examples and imports ordered rows without changing layout or photos",async ()=>{
  const sheets=workbookSheets(blocks,schema);
  const instructions=sheets[0];
  assert.equal(instructions.sheet,"Հրահանգներ");
  assert.ok(instructions.data.some(row=>row[0].value==="Լոգո"));
  const hero=sheets.find(sheet=>sheet.sheet==="Վերնամաս");
  assert.deepEqual(hero.data[0].map(cell=>cell.value),["Վերնագիր"]);
  assert.equal(hero.data[1][0].backgroundColor,"#ededed");
  assert.deepEqual(readWorkbook(await roundTrip(sheets),blocks,schema).changes,[]);

  hero.data[2][0].value="Նոր վերնագիր";
  const services=sheets.find(sheet=>sheet.sheet==="Ծառայություններ");
  services.data[2]=[null,"Ծառայություն Ա","5000"];
  services.data[3]=[null,"Ծառայություն Բ","10000"];
  const hours="Երկ–Ուրբ՝ 10:00–20:00\n Շբթ՝ 11:00–16:00";
  sheets.find(sheet=>sheet.sheet==="Կոնտակտներ").data[2]=[null,hours];

  const result=readWorkbook(await roundTrip(sheets),blocks,schema);
  assert.deepEqual(result.errors,[]);
  assert.equal(result.blocks[0].enabled,false);
  assert.deepEqual(result.blocks[0].content.items,[
    {name:"Ծառայություն Ա",price:"5000"},{name:"Ծառայություն Բ",price:"10000"},
  ]);
  assert.deepEqual(result.blocks[1].content,{title:"Նոր վերնագիր",image:{path:"photo.webp"}});
  assert.deepEqual(result.blocks[2].content,{email:"previous@example.com",hours});
});

test("invalid form values identify the Excel sheet and actual row",async ()=>{
  const sheets=workbookSheets(blocks,schema);
  sheets.find(sheet=>sheet.sheet==="Կոնտակտներ").data[2]=["invalid"];
  sheets.find(sheet=>sheet.sheet==="Ծառայություններ").data[4]=[null,null,"անվճար"];
  const {errors}=readWorkbook(await roundTrip(sheets),blocks,schema);
  assert.deepEqual(errors.map(({sheet,row})=>[sheet,row]),[
    ["Կոնտակտներ",3],["Ծառայություններ",5],["Ծառայություններ",5],
  ]);
});

test("hours preserve free text and expose structured metadata only for complete, unambiguous schedules",()=>{
  const text="Երկ–Ուրբ՝ 10:00–20:00\nՇբթ՝ 11:00–16:00";
  assert.equal(workingHoursText(text),text);
  assert.deepEqual(schemaOpeningHours(text),["Mo,Tu,We,Th,Fr 10:00-20:00","Sa 11:00-16:00"]);
  assert.equal(schemaOpeningHours(text+"\nՆախապես զանգահարեք"),null);
  assert.equal(schemaOpeningHours("Երկ՝ 20:00–10:00"),null);
  assert.equal(schemaOpeningHours(""),null);
  assert.equal(workingHoursText([{day:"mon",from:"10:00",to:"20:00"}]),"Երկուշաբթի՝ 10:00–20:00");
});

test("grouped workbook imports multiple pages and preserves service photos",async ()=>{
  const {siteWorkbookSheets,readSiteWorkbook}=await import("./workbook.js");
  const pages=[
    {id:"home",slug:"",blocks:[blocks[1]]},
    {id:"services",slug:"services",blocks:[{...blocks[0],content:{
      items:[{name:"Ծառայություն",price:"5000",image:{path:"service.webp",alt:""}}],
    }}]},
  ];
  const definitions=schema.map(definition=>definition.type==="services"?{
    ...definition,fields:definition.fields.map(field=>field.type==="repeatable"?{
      ...field,fields:[...field.fields,{key:"image",type:"image",label:"Լուսանկար"}],
    }:field),
  }:definition);
  const grouped=siteWorkbookSheets(pages,definitions);
  assert.match(grouped[1].sheet,/^1 /);
  assert.match(grouped[2].sheet,/^2 /);
  grouped[1].data[2][0].value="Նոր գլխավոր էջ";
  grouped[2].data[2]=[null,"Ծառայություն","6000"];

  const result=readSiteWorkbook(await roundTrip(grouped),pages,definitions);
  assert.deepEqual(result.errors,[]);
  assert.deepEqual(result.drafts.map(page=>page.id),["home","services"]);
  assert.equal(result.drafts[1].blocks[0].content.items[0].image.path,"service.webp");
  assert.equal(result.drafts[1].blocks[0].content.items[0].price,"6000");
});
