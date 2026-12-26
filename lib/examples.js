export const examples=[
  {id:"tourism",industry:"tourism",label:"Տուրիստական",slug:"example-tour"},
  {id:"clinic",industry:"dental",label:"Կլինիկա",slug:"example-clinic"},
  {id:"beauty",industry:"beauty",label:"Գեղեցկության սրահ",slug:"example-beauty"},
  {id:"shop",industry:"shop",label:"Խանութ",slug:"example-shop"},
  {id:"education",industry:"education",label:"Կրթական կենտրոն",slug:"example-education"},
  {id:"restaurant",industry:"restaurant",label:"Ռեստորան և սրճարան",slug:"example-restaurant"},
];

export const exampleMessage="Սա օրինակ կայք է։ Ձեր կայքում հայտերը կգան Telegram-ով և CRM-ում։";
export const exampleStart=(industry,tracked=false)=>(
  (tracked?"https://siteon.am":"")+"/start?"+new URLSearchParams({
    industry,...(tracked && {utm_source:"example",utm_campaign:industry}),
  })
);
