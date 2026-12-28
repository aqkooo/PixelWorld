import {bitmap} from "../render/pixel";

// Each utility mark is drawn in whole pixels, even at the smallest HUD size.
const shapes = {
  dice: [" ##########","############","##  ####  ##","##  ####  ##","############","#####  #####","#####  #####","############","##  ####  ##","##  ####  ##","############"," ##########"],
  pinned: ["      #","     ###","     ###","    #####","#############"," ###########","  #########","   #######","   #######","  #### ####","  ##     ##","  #       #"],
  pin: ["      #","     ###","     # #","    ## ##","#####   #####"," ##       ##","  ##     ##","   #     #","   # ### #","  ###   ###","  ##     ##","  #       #"],
  plus: ["   ##","   ##","   ##","########","########","   ##","   ##","   ##"],
  minus: ["########","########"],
  fit: ["####  ####","#        #","#        #","#        #","","","#        #","#        #","#        #","####  ####"],
  close: ["##      ##","###    ###"," ###  ###","  ######","   ####","   ####","  ######"," ###  ###","###    ###","##      ##"],
  pause: Array(10).fill("###  ###") as string[],
  step: ["#      ##","##     ##","####   ##","#####  ##","###### ##","###### ##","#####  ##","####   ##","##     ##","#      ##"],
  left: ["    ##","   ###","  ###"," ###","###","###"," ###","  ###","   ###","    ##"],
  right: ["##","###"," ###","  ###","   ###","   ###","  ###"," ###","###","##"],
  undo: ["    #","   ##","  ###"," #########","###########"," ###########","  ###     ##","   ##     ##","    #    ##","       ###"],
  redo: ["       #","       ##","       ###","  #########"," ###########","###########","##     ###","##     ##"," ##    #","  ###"],
  clean: ["          ##","         ##","    ######","  ####  ###"," ##  # #  ##","##  ###    ##"," ## ##    ##","  ###   ###","  #######"," ##","##"],
  restore: ["    ####","  ########"," ##  ##  ##","##  ####  ##","##  ####  ##"," ##  ##  ##","  ########","    ####"],
  circle: ["   ####","  ######"," ##    ##","##      ##","##      ##","##      ##","##      ##"," ##    ##","  ######","   ####"],
  square: ["##########","##########",...Array<string>(6).fill("##      ##"),"##########","##########"]
};

export function mark(button:Element, name:keyof typeof shapes){
  if(button.firstElementChild?.getAttribute("data-mark")===name)return;
  const c=document.createElement("canvas");
  c.width=c.height=16;
  c.className="mark";
  c.dataset.mark=name;
  c.setAttribute("aria-hidden","true");
  const tile=bitmap("mark:"+name,16,16,p=>{
    const rows=shapes[name];
    const x=(16-Math.max(...rows.map(r=>r.length)))>>1;
    const y=(16-rows.length)>>1;
    p.rows(x,y+1,{"#":"#391b1c"},rows);
    p.rows(x,y,{"#":name==="pinned"?"#ffc857":name==="pin"?"#a0bdd1":name==="close"?"#ffb88a":"#fff1b3"},rows);
  });
  const ctx=c.getContext("2d")!;
  ctx.imageSmoothingEnabled=false;
  ctx.drawImage(tile,0,0);
  button.replaceChildren(c);
}
