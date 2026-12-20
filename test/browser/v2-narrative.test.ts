import {test} from 'node:test';
import assert from 'node:assert/strict';
import {transcript} from '../fixtures/v2-transcript.ts';

test('实物卡正文往返 · 三档自由正文、原书命中、EJS 预算、SQLite 裁决与下一轮提示',async t=>{
  const log=transcript();
  await t.test('一 · 铜屑与黑暗',async t=>{
    const {turn}=await log.session(t,'一 · 铜屑与黑暗｜奥尔登到北门外');
    const start=await turn('我是矮人赫达，在奥尔登落脚，靠修枪吃饭。',
      '晨钟才响，鸽子就从大教堂的檐沟里滚下来。卖松饼的把炉边最矮的凳子勾给你。凳面一道深槽，正好能搁稳枪管。\n\n“上一个坐这儿的也是修枪的。”她把胳膊肘往围裙上擦了擦，“你们的手上，那些亮晶晶的东西怎么总洗不掉？”',
      [{op:'begin',city:'alden',race:'race.dwarf',name:'赫达'}],['奥尔登=alden','矮人=race.dwarf','begin{']);
    assert.equal(start.pc.skills.gunsmith,1);
    assert.equal(start.pc.skills.metallurgy,2);
    const wall={op:'cast',spell:'spell.wall',tier:1};
    const bright=await turn('掌心是铜屑。趁太阳照着它们，我想在凳子前试试折壁。',
      '她俯下脸去瞧。你把手一翻，掌纹里一星一星的铜屑便映到她鼻尖上。她等了半晌，试探着往凳前伸了根手指。指尖穿过金亮的尘埃，碰到了粗糙的木头。',
      [wall],['gunsmith 1','折壁=spell.wall','光照 明亮'],/见光/);
    assert.equal(bright.pc.sanity.cur,start.pc.sanity.cur);
    const prayer=await turn('把凳子还给她，再向长席祈祷，替迟归的人留个位置。',
      '“放那边吧。缺了一条腿，得靠着墙。”\n\n木凳一离开炉边，露出地上半圈白粉画的餐桌。祷词落在缺口里。卖松饼的把一只翻扣的碗扶正，又添了一柄木勺。',
      [{op:'pray',deity:'deity.long_table',words:'替迟归的人留个位置。'}],['长席=deity.long_table','施法点见光']);
    const reply=prayer.hooks.find(h=>h.kind==='prayer');
    assert.ok(reply?.text);
    assert.ok(prayer.pc.sanity.cur<bright.pc.sanity.cur);
    await turn('记下长席的回应，然后去城门军械铺。',
      '白粉线下垂着一排苍白的脚掌。那只空碗里，有什么湿漉漉的东西舔了一下勺背。等街上传来铁闸开动的绞链声，碗已经空了。\n\n军械铺门口的学徒正用油布擦一对并排的枪管。见你低头看他的手，他赶忙把布换了个干净角。',
      [{op:'note',text:reply.text},{op:'move',to:'alden.b.gate_armory'}],[reply.text,'城门军械铺=alden.b.gate_armory']);
    const bought=await turn('让我验过撞针。我买击发双管猎枪和两份铅弹。',
      '两根撞针留下的凹痕一样深。学徒松了口气，从纸包里捏出铅丸给你看，拇指甲一刮，软铅上就多了一弯新月。“这批我自己浇的。圆不圆，您在柜子上滚一滚。”',
      [{op:'buy',item:'wpn.double',n:1},{op:'buy',item:'amm.lead',n:2}],['击发双管猎枪=wpn.double','铅弹=amm.lead']);
    assert.equal(bought.pack.weapons[0]?.loaded,0);
    assert.ok(bought.pack.zhan<prayer.pack.zhan);
    const loaded=await turn('带上双管猎枪，给一根枪管装好铅弹，另一根空着。',
      '铅丸在柜面上走了条笔直的线，停在一个烧黑的火药洞前。通条沉下去，又缓缓抽了出来。学徒把余下的弹药包紧，折口朝上放进干燥的皮套。',
      [{op:'equip',weapon:'wpn.double'},{op:'reload',weapon:'wpn.double',ammo:'amm.lead'}],['膛内 0','amm.lead']);
    assert.equal(loaded.pack.weapons[0]?.loaded,1);
    const gate=await turn('到学院围地，看看谁也要出北门。',
      '把守铁闸的士兵正在用鞋底拍掉靴跟上的泥。旁边的长桌上摊着一张空白的测绘纸，四个角压着小石子。队伍过完一拨，又排起一拨，纸上始终没添一笔。',
      [{op:'move',to:'alden.d.academy_close'}],['膛内 1','学院围地=alden.d.academy_close']);
    const guide=gate.present.find(p=>p.talkable&&p.attitude>=0);
    assert.ok(guide);
    const partner=await turn('请'+guide.name+'同行，只到铁闸外面，帮我看一回施法点。',
      '“你要我一直看着？”'+guide.name+'低下头，用靴尖把路面上的一颗石子拨到闸下。“就看它吧。它要是动了一寸，我都能告诉你。”',
      [{op:'join',who:guide.id}],[guide.id]);
    assert.equal(partner.party[0]!.name,guide.name);
    const exit=partner._acts!.find(x=>x.op?.action==='cross'&&x.op.gate==='alden.gate.0');
    assert.ok(exit);
    const night=await turn('一起出北门。提灯先别点。',
      '门内最后一截日光停在铁齿上。迈过那道线，眼睛便找不到可以停靠的东西了。一粒碎石被鞋底压响。身旁有人低声说：“我在盯着呢。”',
      [{op:'act',id:exit.id}],[exit.id,guide.name]);
    assert.equal(night.where.zone,'wild');
    assert.equal(night.where.observed,true);
    assert.equal(night.where.lit,'pitch');
    const watched=await turn('让同伴盯住碎石，我再用一次折壁。',
      '身旁的呼吸一下子屏住了。风从门缝里钻出来，径直擦过你的手腕。“没动。”等了几息，那声音又补了一句，“连灰都没动。”',
      [wall],['有人看着','城门外是永夜','spell.wall'],/直视/);
    assert.equal(watched.pc.sanity.cur,night.pc.sanity.cur);
    const alone=await turn('请'+guide.name+'退回门里，不要再看这里。',
      '“那我在里头等你。三下短的，听见没？敲三下我就叫他们开。”\n\n脚步退远。铁齿合拢的震颤沿着脚底爬到膝头，接着连那点颤动也消失了。',
      [{op:'leave',who:guide.id}],[guide.id,'直视施法点']);
    assert.equal(alone.where.observed,false);
    const cost=await turn('四周没有目光了。我背着门，在同一个地方施展折壁。',
      '这一次，风在手腕前三寸忽然折向一旁。碎石沿着看不见的斜面滚了两圈。你记得该敲门，却一时想不起自己的手有几根指头。枪托上那道细细的接缝，摸起来像一张嘴。',
      [wall],['无人观测','spell.wall','施法须暗处无人观测']);
    assert.ok(cost.pc.sanity.cur<alone.pc.sanity.cur);
    assert.ok(!cost.where.wild!.anchored&&!cost.pack.lamp.lit);
    const back=await turn('敲三下，回城。不要在野地插灯。',
      '第一下敲在铆钉上，第二下有点偏。第三下还没落稳，里头已经有人在催绞盘。麦饼的香味先钻了出来。门下那颗石子没有跟上，最后一线黑暗也被铁齿咬断了。',
      [{op:'city',action:'return'}],['折壁。理智减少','这片野地还没插灯']);
    assert.equal(back.where.city,'alden');
  });
  await t.test('二 · 退件戳与新门牌',async t=>{
    const {turn,decision}=await log.session(t,'二 · 退件戳与新门牌｜奥尔登的学院、牌室与公证所');
    const course='alden.course.literacy',game='alden.game.manor',home='alden.p.brick_flat';
    await turn('我叫伊芙，是人类。带着母亲寄来的退信，在奥尔登找地方学认字。',
      '信封背面是一幅拙劣的地图。画地图的人把风车画得很大，却没给街巷留地方。面包商看了好久，把信还给你：“这倒好找。跟着背铅字箱的学生走，别跟着买白面包的走。”',
      [{op:'begin',city:'alden',race:'race.human',name:'伊芙'}],['人类=race.human']);
    await turn('跟着学生走进圣座学院，去活字与识字课的报名处。',
      '铅字箱在长廊上一路哐啷。进了门，那声音被厚毡一口吞下。讲台前放了两只木盘，盘底各印了一个字，左边的收学费，右边的收写错的信。右边已经满了。',
      [{op:'move',to:'alden.b.solar_academy'}],['圣座学院=alden.b.solar_academy','活字与识字='+course]);
    const enrolled=await turn('报名活字与识字，把这封退信交给老师当练习。',
      '老师摊开那封信，把沾了红墨的手指藏进袖口。“有人肯拿真的信来，倒省我编了。头一件事，信的正面朝哪边？”',
      [{op:'study',course,action:'enroll'}],[course,'报名']);
    assert.equal(enrolled.assets.courses[0]?.attended,0);
    const lessons=[
      ['第一节，先找出邮戳和收件栏。','窗格的影子从邮戳上横过。老师拿细铁尺分开叠在一起的两行字，叫你沿着尺边一格一格往下读。'],
      ['第二节，我把街道名排成铅字，印在纸边。','墨辊走过，左右颠倒的铅字在纸上重新站正了。面包街的“街”少了半边。老师俯身一吹，缺角里飞出一点纸毛。'],
      ['第三节，我找找退件的原因。','母亲在门牌后面留了长长一道空白，像是等着谁来替她补齐。老师轻敲那道空白，翻过沙漏，把一张试题放在了桌角。']
    ] as const;
    for(const [i,lesson] of lessons.entries()){
      const attended=await turn(lesson[0],lesson[1],[{op:'study',course,action:'attend'}],[course,i+'/3']);
      assert.equal(attended.assets.courses[0]?.attended,i+1);
    }
    const exam=await turn('参加笔试。退件戳旁该重抄的是街道门牌和房间。',
      '笔尖在纸上停了停。老师的红笔从第一行滑到最后一行，在“房间”两个字下面画了一道横线。“要是楼里有七户，这两个字能省邮差一整段楼梯。”',
      [{op:'study',course,action:'exam',answer:'街道门牌和房间'}],['3/3','待考']);
    assert.ok(exam.assets.courses[0]?.exam?.includes('通过'));
    assert.ok(exam.pc.skills.literacy!>=2);
    await turn('收好证书，去庄园牌室。今晚的门牌我要自己写。',
      '合格的印章压在学籍页上，像只小小的红靴子。庄园牌室门口也有个红印，守门人蘸湿拇指一擦，笑了：“果酱。今天的点心比牌好。”',
      [{op:'move',to:'alden.b.manor_card_room'}],['证书存入学籍','庄园牌室=alden.b.manor_card_room']);
    const dealt=await turn('在庄园廿一押一盏。先看手牌和庄家的明牌。',
      '荷官把筹码拨进绿绒上的圆圈。两张牌贴着桌面滑来，边角刚好抵在一起。对面的人把一张牌翻给大家看，另一张压在掌下。',
      [{op:'gamble',action:'bet',game,stake:100}],['庄园廿一='+game]);
    assert.equal(dealt.assets.bets[0]?.zhan,100);
    const hand=dealt.hooks.find(h=>h.kind==='gamble')!.text;
    const count=hand.match(/手牌 (\d+),(\d+)，共(\d+)点。庄家明牌 (\d+)/);
    assert.ok(count,hand);
    const stood=await turn('不再要牌，停。','“'+count[1]+'，'+count[2]+'。您手里是 '+count[3]+' 点。我这边明着的是张 '+count[4]+'。您停了。”荷官亮出掌心下的牌。隔座的老先生放下了点心，手在半空中停着，像怕碰歪了什么。',
      [{op:'gamble',action:'stand',game}],[hand]);
    assert.equal(stood.assets.bets.length,0);
    const result=stood.hooks.find(h=>h.kind==='gamble')!.text;
    assert.match(result,/净额/);
    const paidOut=result.match(/闲 (\d+) 对庄 (\d+)，净额 (\d+)厘/);
    assert.ok(paidOut&&Number(paidOut[2])>21&&Number(paidOut[3])>0,result);
    assert.equal(stood.pack.zhan,dealt.pack.zhan+100+Number(paidOut[3]));
    const visit=await turn('听完结账，去看看红砖公寓的格局。打算买，不租。',
      '“庄家 '+paidOut[2]+' 点，爆了。您这 '+paidOut[1]+' 点可真坐得住。”荷官先退回本金，又往你手边推了 '+paidOut[3]+' 厘。老先生这才咬下那一口。\n\n红砖公寓临街的窗子刚洗过。房主让你站到窗旁，看清对街风车的影子会遮住哪一块地板。“床搁这边，早上能多睡会儿。”',
      [{op:'move',to:home},{op:'home',action:'view',home,tenure:'buy'}],[result,'红砖公寓='+home]);
    const bid=visit._acts?.find(x=>x.op?.action==='offer'&&x.op.home===home);
    assert.ok(bid?.op);
    const quote=Number(bid.op.amount);
    assert.ok(quote>0);
    await turn('按挂牌价出价，谈妥就和房主去公证所。',
      '两人一前一后把数目抄在纸上。房主把两行数字叠在窗玻璃上，比过一遍才把钥匙收进兜里。公证所的黄铜天平有些偏，书记员正拿一片薄纸垫它的脚。',
      [{op:'act',id:bid.id,amount:quote},{op:'move',to:'alden.b.notary_house'}],[bid.id,String(quote),'alden.b.notary_house']);
    const contract={op:'buy_home',action:'notarize',property:home};
    const proposal=await turn('请开红砖公寓的过户单，先让我核对一下。',
      '书记员一张一张翻出底单，把空着签字栏的那张推到桌边。“念给您听，还是您自己看？”他把吸墨纸压在印章上。房主的手还插在兜里。',
      [contract],['红砖公寓='+home,'buy_home']);
    const refused=await decision(false,'button');
    assert.deepEqual(refused.assets,proposal.assets);
    assert.equal(refused.pack.zhan,proposal.pack.zhan);
    const revised=await turn('刚才那张作废。我要自己念门牌，念完再提交红砖公寓的过户单。',
      '旧纸被打了个对穿的圆孔。这回，书记员把新纸转了半圈，让字朝向你。街名、楼号、房间，逐行念完，他把印章挪到了你右手边。“还差您一句准话。”',
      [contract],['旅人取消','红砖公寓='+home]);
    assert.equal(revised.pack.zhan,refused.pack.zhan);
    const paid=await decision(true,'chat');
    assert.equal(paid.pack.zhan,refused.pack.zhan-quote);
    assert.ok(paid.assets.homes.some(h=>h.id===home&&h.tenure==='buy'));
    const key=await turn('领钥匙，回红砖公寓，在退信上补齐自己的地址。',
      '公证印压下去，房主终于把手从兜里抽出来。短钥匙开楼下的门，长钥匙开楼上那间。\n\n进屋时风车的影子正扫过床脚。你把退信摊在窗台上。原来空着的那一行，如今每个字都有地方落了。',
      [{op:'home',action:'keys',home},{op:'move',to:home},{op:'note',text:'给母亲的回信，门牌后记得写房间。'}],
      ['红砖公寓已公证','（自有）']);
    assert.equal(key.where.building,home);
    assert.ok(key._notes?.some(n=>n.includes('给母亲的回信')));
  });
  await t.test('三 · 潮湿的剪报',async t=>{
    const {turn}=await log.session(t,'三 · 潮湿的剪报｜宵见到阿什港');
    const fox=await turn('我叫千枝，是狐支脉的兽人，在宵见的港町替人配香。',
      '纸伞搁在门外的陶缸里，雨水顺着伞骨滴下去。铺里挂了三枚风铃，最小的那枚不响。穿水手领衫的女学生在门槛外鞠了一躬，递来一只绣有船锚的香袋。\n\n“劳您闻一闻。昨晚，有人在我哥哥的铺位上找到了它。”',
      [{op:'begin',city:'yoimi',race:'race.beastfolk',lineage:'fox',name:'千枝'}],['宵见=yoimi','狐=fox','race.beastfolk']);
    assert.equal(fox.pc.skills.herbalism,3);
    assert.equal(fox.pc.skills.divination,1);
    const paper=await turn('辨辨袋里是哪种草药，再买一份本地报纸，看看米店市价和今日各栏。',
      '迎着风，那股气味是寻常的干艾。把袋口捻开，艾叶之下却藏着一点咸腥。有人拿药香盖住了从海上带回来的气味。\n\n送报的小车刚过，车辙里盛着细雨。女孩把袖口叠了两折，才伸手替你压住卷起来的报角。',
      [{op:'news'}],['大正和洋折衷','herbalism 3','兽人／亚人·狐','米店市价']);
    const notice=paper.hooks.find(h=>h.kind==='read')!;
    const noticeMore=paper.hooks.find(h=>h.kind==='read_more')!;
    assert.equal(notice.must,true);
    assert.equal(noticeMore.must,false);
    assert.match(notice.text,/米店市价/);
    assert.doesNotMatch(notice.text+noticeMore.text,/尚有 0 张灯牌/);
    assert.ok(paper.pack.zhan<fox.pack.zhan);
    const office=await turn('把头条剪给她，拿着香袋去远洋公会宵见分署。',
      '失联册上没有待领的灯牌，今日版面连那一栏也没排。女孩把剪报仔细折好，再鞠一躬。她走下石阶的时候，铺檐下那枚一直不响的风铃响了。\n\n分署里的挂钟走得很急。有人把船期写在玻璃上，从柜台里面看出去，黑海两个字是反的。',
      [{op:'move',to:'yoimi.b.ocean_office'}],['米店市价','远洋公会宵见分署=yoimi.b.ocean_office']);
    const ticket=office._acts!.find(a=>a.op?.op==='ticket'&&a.op.line==='line.ship.ashport_yoimi');
    assert.ok(ticket);
    const port=await turn('搭下一班黑海装甲邮轮去阿什港。船票留着，到岸时我要核对两地的钟。',
      '“一路平安。”柜员隔着玻璃朝你欠身，把一张打了两个孔的硬纸票从缝里送出来。\n\n开船以后，船舷外只剩探照灯扫过的那一小片水。第三次听见餐铃时，船员已经把靠港用的粗缆搬上甲板。有人将一张新时刻表钉在舱门上。',
      [{op:'act',id:ticket.id}],[ticket.id,'黑海装甲邮轮','line.ship.ashport_yoimi']);
    assert.equal(port.where.city,'ashport');
    assert.equal(port.where.building,'ashport.b.pier_ironship');
    assert.ok(port.time.day>office.time.day);
    assert.ok(port.pack.zhan<office.pack.zhan);
    assert.notEqual(port.where.style?.id,office.where.style?.id);
    const ride=port.hooks.find(h=>h.kind==='ticket')!;
    assert.match(ride.text,/出发.*到站/);
    const issue=await turn('拿票对钟，向码头工买今天的报纸，看看油舱结算和招水手一栏。',
      '“票上的点儿？那是原定的。抬头，栈桥上那面才是港口的钟。”\n\n缆绳砸上木桩。起重机一转，焦油和咸鱼的味道一起压了下来。码头工把报纸从油布底下抽出来，用一只黑指甲点着版缝：“找船看右边。找活儿，翻个面。”',
      [{op:'news'}],['短句带水手行话','阿什港','油舱结算','黑海装甲邮轮']);
    const sheet=issue.hooks.find(h=>h.kind==='read')!;
    const sheetMore=issue.hooks.find(h=>h.kind==='read_more')!;
    assert.equal(sheet.must,true);
    assert.equal(sheetMore.must,false);
    assert.match(sheet.text,/油舱结算/);
    assert.match(sheetMore.text,/招水手.*招聘/);
    assert.notEqual(sheet.text,notice.text);
    assert.ok(issue.pack.zhan<port.pack.zhan);
    const clue='把香袋上的船锚拓下来，去值班室问谁领过焦油。';
    const next=await turn('把这份报纸和宵见的剪报夹在一起，记下值班室玻璃的线索。',
      '两张纸叠在膝上，海风一吹，薄的那张透出了底下的粗黑字迹。值班室的玻璃从里侧涂满了焦油。\n\n“昨晚才涂的。”码头工咬断一截缝帆线，“省得有人往里看。”他的眼睛落到香袋的船锚上，手里的针停了。',
      [{op:'note',text:clue}],['值班室玻璃','note']);
    assert.ok(next._notes?.includes(clue));
  });
  log.save();
});
