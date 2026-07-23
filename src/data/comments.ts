import type { ResultType } from '../types';

export interface DialogueThread {
  text: string;
  reply: string;
}

export type FailureEvent =
  | 'empty_cup'
  | 'fanta_sea'
  | 'stirred_mud'
  | 'violent_pour'
  | 'no_ice'
  | 'crushed_ice_melt'
  | 'ice_overload'
  | 'overflow'
  | 'underfilled'
  | 'waterlogged'
  | 'soda_volcano'
  | 'pulp_heavy'
  | 'burnt_overextract'
  | 'syrup_dominant'
  | 'acid_clash'
  | 'coffee_dominant'
  | 'orange_dominant'
  | 'no_coffee'
  | 'no_orange'
  | 'beauty_trap';

/**
 * C-GRAM 评论与帖子文案数据。
 * 每类失败 10–15 条，成功夸夸池 14+ 条。
 * 刻薄只针对饮料，不针对人。
 */

export const FAILURE_COMMENTS: Record<Exclude<ResultType, 'success'>, string[]> = {
  muddy_layer: [
    '哇，好自然的下水道渐变。',
    '分层呢，离家出走了？',
    '不懂就问，这是洗杯水吗？',
    '橙C没看见，事故现场看见了。',
    '这个浑浊度，很有自知之明。',
    '咖啡和橙汁在里面打了一架，都输了。',
    '像极了我周一早上的脑子。',
    '搅之前能不能先问一下橙子的意见。',
    'This is giving 工地奶茶。',
    '层次感为零，勇气可嘉。',
    '杯子是无辜的，真的。',
    '渐变界的事故现场，respect。',
  ],
  sour_bitter: [
    '光看图牙已经酸了。',
    '橙汁和咖啡有仇吧？',
    '喝完不用困了，疼醒的。',
    '一杯把酸苦都占全了，厉害。',
    '这杯的情绪比我还稳定，稳定地难喝。',
    '柠檬看了都喊内行。',
    '酸到可以申请当卸妆水了。',
    '苦得很有层次，酸得很没道理。',
    'My teeth just filed a complaint.',
    '建议搭配胰岛素和勇气一起服用。',
    '这不是饮料，是味觉军训。',
  ],
  too_sweet: [
    '咖啡呢？被糖腌入味了？',
    '胰岛看了连夜辞职。',
    '橙C美式，糖浆是大股东。',
    '看起来就很粘牙。',
    '糖浆倒得比我的人生还满。',
    '这杯应该申报甜品，不是咖啡。',
    '牙医给你点了赞。',
    '甜度超标，苦味失踪。',
    'So sweet my fillings are scared.',
    '咖啡只是来打个卡就走了。',
    '这杯喝完可以直接去演糖葫芦。',
  ],
  watery: [
    '好清淡，味道都没打扰到水。',
    '这杯主要成本是杯子吧。',
    '咖啡和橙汁只是友情出演。',
    '隔着屏幕都能喝出水味。',
    '水洗橙C，主打一个概念。',
    '味道淡到需要考古。',
    '这杯的存在感全靠冰块撑着。',
    'H₂O with a hint of ambition.',
    '浓缩：我来过，我走了。',
    '杯子里开了一场泳池派对。',
    '喝完跟没喝一样，效率很高。',
  ],
  burnt_medicine: [
    '烤橘子拌烟灰是吧。',
    '这杯看着能治风寒。',
    '橙子上辈子犯什么错了？',
    '喝不到，但已经有中药味了。',
    '萃取过度到开始忏悔了。',
    '这杯应该装在棕色药瓶里卖。',
    '苦得很有药效。',
    '同仁堂看了想联名。',
    'Burnt. 就是 burnt，没有别的形容词。',
    '烟熏风橙C，主打一个祛火。',
    '这杯的灵魂已经碳化了。',
  ],
  pulp_aquarium: [
    '杯里这些是原住民吗？',
    '好有生命力的一杯。',
    '建议再放两条鱼。',
    '喝一口还得嚼，挺全面。',
    '果肉密度赶上热带雨林了。',
    '这是橙C还是橙子尸体打捞现场？',
    '每一口都是惊喜，物理意义上的。',
    'Pulp said: we live here now.',
    '杯子快变成生态缸了。',
    '喝这杯需要配一把叉子。',
    '果肉多到可以申请居住证了。',
  ],
  bubble_chaos: [
    '这杯情绪挺不稳定。',
    '橙C美式火山限定款？',
    '气泡都在替它求救。',
    '拍快点，再等会儿要喷了。',
    '碳酸和浓缩在里面开辩论赛。',
    '这杯的气泡比我的群聊还吵。',
    '看着就嘶嘶作响。',
    'It’s giving science fair volcano.',
    '气泡水加浓缩，谁教你的？站出来。',
    '这杯需要的是灭火器，不是吸管。',
    '泡沫即将接管这杯的外交权。',
  ],
  pretty_but_bad: [
    '颜值确实能骗一个算一个。',
    '好看，建议别喝。',
    '滤镜很甜，味道应该很酸。',
    '这杯最大的优点是喝不到。',
    '分层美如画，入口想喊妈。',
    '典型的照骗型选手。',
    'She looks expensive and tastes like regret.',
    '脸蛋天才，味觉灾难。',
    '这杯适合当遗照，不适合当饮料。',
    '评论区夸颜值的都没喝过，鉴定完毕。',
    '美貌是它唯一的防护措施。',
  ],
  coffee_overload: [
    '橙子是来杯底实习的吗？',
    '咖啡倒这么多，是有心事？',
    '橙汁负责染色，懂了。',
    '这杯和橙子不太熟吧。',
    '浓缩浓度超标，橙子请求退出群聊。',
    '这杯的名字应该叫「橙味美式」。哦不，连橙味都没有。',
    'Espresso said: this is my house now.',
    '橙汁：我只是来走个红毯。',
    '一口下去直接看见太奶。',
    '咖啡因含量可以申请危险品运输了。',
    '橙子在这杯里的戏份，还不如杯垫。',
  ],
  orange_overload: [
    '咖啡来上班五分钟就走了？',
    '这不就是脏脏橙汁。',
    '咖啡在这杯里挺没地位的。',
    '橙汁单方面宣布联名。',
    '浓缩：我是来客串的。',
    '这杯的咖啡含量属于微量元素。',
    'Orange juice with a coffee rumor.',
    '咖啡：谢邀，人已经在杯外了。',
    '加点色素就敢叫美式？',
    '这杯应该出现在早餐自助，不是咖啡店。',
    '橙汁浓度高到可以抵扣维生素了。',
  ],
};

/**
 * A. 主事故细事件池。
 * 与配方参数直接绑定；同一个粗结果可以命中多个细事件，发帖时优先抽这里。
 */
export const EMPTY_CUP_COMMENTS: string[] = [
  'Bruh，this is a glass reveal.',
  '配方表打开了，配方没来。',
  '空气与杯壁达成了完美分层。',
  '0ml but somehow still over budget.',
  '这杯的咖啡因含量很适合睡前。',
  'Girl，the recipe is a concept.',
  '终于一杯不会酸、不会苦、也不会存在的橙C。',
  '评论区先喝吧，杯子里没有。',
  '不是少冰，是少饮料。',
  'The drink is serving negative space.',
  '这杯主打一个入口即无。',
  '配料表干净得有点过分了。',
];

export const FAILURE_EVENT_COMMENTS: Record<FailureEvent, string[]> = {
  empty_cup: EMPTY_CUP_COMMENTS,
  fanta_sea: [
    'Is this the real life, or is it Fanta sea?',
    'No espresso, just a Fanta situation.',
    '橙C美式没来，芬达替它上班了。',
    'Bohemian Rhapsody，但橙味汽水版。',
    '这杯离美式很远，离芬达很近。',
    'This is giving Fanta with a résumé.',
  ],
  stirred_mud: [
    '搅拌棒进去十秒，分层直接办理退网。',
    '都分好层了还搅，bruh 你图什么。',
    '这一下不是搅匀，是把颜值按掉了。',
    '咖啡和橙汁本来各自体面，现在一起狼狈。',
    '搅完像雨天鞋底踩出来的颜色。',
    '恭喜，一根搅拌棒完成全杯降级。',
  ],
  violent_pour: [
    '这个倒法，不知道的以为杯子欠你钱。',
    '水流一砸下去，所有层次当场散会。',
    'Babe，调饮料不是高空跳水。',
    '倒得很有气势，成品负责承担后果。',
    '慢一点会怎样，是赶末班车吗？',
    '液体刚进杯就经历了工伤。',
  ],
  no_ice: [
    '一块冰都不给，拿什么托住咖啡层？信念吗？',
    '无冰挑战成功，分层挑战失败。',
    '咖啡直接砸到底了，现场没有缓冲区。',
    '这杯不是少冰，是冰块集体请假。',
    '没有冰还硬分层，胆子比配方大。',
    '冰：这个项目从一开始就没邀请我。',
  ],
  crushed_ice_melt: [
    '碎冰铺这么满，五分钟后喝融雪水。',
    '看似冰很多，其实每一颗都在加水。',
    '碎冰不是滤镜，它是真的会化。',
    '刚拍完很满，端起来已经淡了。',
    '这杯的隐藏配料叫持续注水。',
    '碎冰忙着融，风味忙着走。',
  ],
  ice_overload: [
    '杯里全是冰，饮料只是填缝剂。',
    '这一杯的主角是制冰机吧。',
    '喝两口见底，嚼冰嚼到毕业。',
    '冰量很 generous，饮料量很 symbolic。',
    '这不是加冰，是给冰块上色。',
    '杯子看着挺满，液体没分到几个座位。',
  ],
  overflow: [
    '都漫出去了还在倒，舍不得松手是吧。',
    '杯沿已经报警，手上还在加码。',
    '配方写了毫升，你执行成了洪水预警。',
    '桌子也喝上了，服务挺周到。',
    '这一杯最后的容器是桌面。',
    '量杯不用，抹布倒是马上用得上。',
  ],
  underfilled: [
    '这么一点是试饮装还是杯底押金？',
    '杯子租这么大，内容物就来参观一下。',
    '半天调出一口，仪式感赢麻了。',
    '这不是留白，是真没倒够。',
    '液面低得像在躲镜头。',
    '一杯的架势，一shot的份量。',
  ],
  waterlogged: [
    '水加到这个份上，橙C只是前情提要。',
    '配方里水的发言时间是不是太长了。',
    '一口下去，水味率先自我介绍。',
    '咖啡和橙汁双双被稀释成传闻。',
    '这杯清澈得很，风味也清空得很。',
    '水：谢谢大家，这场我控股。',
  ],
  soda_volcano: [
    '气泡水倒这么多，是准备开瓶喷香槟吗？',
    '杯口那层泡沫已经有自己的天气系统。',
    'Bruh，这不是清爽，是躁动。',
    '浓缩刚进去，气泡立刻开始闹事。',
    '拍照请快，下一秒可能要擦天花板。',
    '一杯饮料，做出了消防演习的紧迫感。',
  ],
  pulp_heavy: [
    '果肉多到吸管需要清障许可。',
    '喝一口先嚼三下，流程挺完整。',
    '这是橙C，还是橙子拆迁现场？',
    '杯底已经建立果肉常住人口。',
    '建议附餐具，吸管处理不了这局。',
    '咖啡负责液体部分，果肉负责占地。',
  ],
  burnt_overextract: [
    '深烘加过萃，苦味今天双倍打卡。',
    '这杯闻着像咖啡机写的辞职信。',
    '萃到最后，豆子已经没有可交代的了。',
    '橙香没出来，焦味先把门焊死。',
    '入口应该不是回甘，是回忆人生。',
    'Nah，这个浓不是高级，是萃取忘了停。',
  ],
  syrup_dominant: [
    '糖浆这个出场时间，比咖啡主角还长。',
    '甜不是问题，甜到封住其他味道才是。',
    '这杯需要的不是吸管，是血糖监测。',
    '橙汁和咖啡只是糖浆的左右护法。',
    '糖加得很自信，比例看得很害怕。',
    '喝完嘴巴能直接参与拔丝。',
  ],
  acid_clash: [
    '酸橙配浅烘还不加糖，牙先替我拒绝了。',
    '两种果酸正面碰撞，没人负责刹车。',
    '这一口下去，五官会自动往中间集合。',
    '浅烘的酸和橙汁的酸在争谁更刺。',
    '醒是能醒，主要是酸醒的。',
    '配方没有缓冲，只有酸度正面输出。',
  ],
  coffee_dominant: [
    '浓缩倒成这样，橙汁只剩色卡功能。',
    '这杯和橙C的关系主要靠标题维持。',
    '咖啡占完镜头，橙子连台词都没领到。',
    'Babe，这叫美式，橙C是友情赞助。',
    '一口下去先心跳，维 C 稍后再议。',
    '橙汁不是少，是已经被浓缩静音了。',
  ],
  orange_dominant: [
    '橙汁开了整场演唱会，咖啡只负责检票。',
    '这不叫橙C美式，叫橙汁擦到一点咖啡。',
    '浓缩那点量，放大镜都得调焦。',
    '咖啡味属于隐藏款，抽不到也正常。',
    '早餐橙汁很完整，美式部分查无此人。',
    'Orange juice featuring one shy espresso drop.',
  ],
  no_coffee: [
    '浓缩都没来，你拿什么叫美式？',
    '咖啡缺席，标题替它完成了出勤。',
    '这杯最大的咖啡元素是评论区在讨论咖啡。',
    '零浓缩橙C美式，概念先跑到饮料前面了。',
    '美式：谢邀，根本没收到地址。',
    '放过命名吧，这就是一杯加冰橙汁。',
  ],
  no_orange: [
    '橙汁少成这样，维 C 得用显微镜找。',
    '没有橙还坚持叫橙C，品牌意识很强。',
    '这杯是美式本人戴了个橙色滤镜。',
    '橙子路过杯口，没进去。',
    '配料表说有橙汁，我选择尊重传说。',
    'C 在哪里？comments 里吗？',
  ],
  beauty_trap: [
    '照片很会，味道最好永远别公开。',
    '这杯把全部预算都花在脸上了。',
    '分层是高定，入口是清仓区。',
    'She served face and nothing else.',
    '看着像九十八，喝着像退款入口。',
    '先拍照吧，喝完这个表情保不住。',
  ],
};

export const SUCCESS_COMMENTS: string[] = [
  'Girl～she ate and left no crumbs.',
  '这杯不是橙C，this is mother.',
  'Oh she served. 分层在认真工作。',
  'Girl，我有被这杯 gag 到。',
  'She understood the assignment，finally.',
  'Okay diva，没必要这么会分层。',
  'Girl～这杯 is giving expensive.',
  'The face card never declines，连杯饮料都懂。',
  'Oh this is clean clean. I’m obsessed.',
  '她什么都没说，但她已经 slayed。',
  'Girl，the gradient is gradienting.',
  'She came, she served, she layered.',
  'I fear she ate，比门店做得还像门店。',
  'Sorry but this cup cleared everyone.',
  '分层利落得像高定剪裁，no notes。',
  '这杯走出了 runway 的气势。',
  'Not a single flaw detected. 我检查了三遍。',
  'Whoever made this, 请开班授课。',
  '这杯的颜值已经进入免税区了。',
  'Layers so sharp they could cut glass. Period.',
];

export const SUCCESS_TITLES: string[] = [
  '今日份橙C，she understood the assignment.',
  '第一次调出这么干净的层。',
  'Orange C but make it fashion.',
  '这杯分层，我本人都不敢这么利落。',
  'Slow pour, high fashion.',
  '橙C美式，但今天走高定路线。',
  'Coffee over ice, drama over nothing.',
];

export const FAILURE_TITLES: string[] = [
  '救命，为什么变成这个颜色了',
  '感觉哪一步不太对',
  '第一次自制橙C，大家轻点骂',
  '比例是不是翻车了……',
  '它本来可以很好看的',
  '实验记录：第 N 次失败',
  '这杯还有救吗，在线等',
];

export const EMPTY_CUP_TITLES: string[] = [
  'Air C Americano.',
  '零添加，字面意义上的。',
  '配方保密，因为根本没有',
  '今日特调：一杯 Nothing',
  '杯子到了，饮料还在路上',
  '第一次把留白做进配方里',
];

export const EMPTY_CUP_REPLY_THREADS: DialogueThread[] = [
  {
    text: '你们不懂，这是解构主义。',
    reply: '解构到只剩杯子了。',
  },
  {
    text: '至少分层很干净。',
    reply: '因为两层都不存在。',
  },
  {
    text: '这杯很适合控糖。',
    reply: '也适合控咖啡、控橙汁、控一切。',
  },
  {
    text: '卖空气也是一种商业模式。',
    reply: '先别给它融资。',
  },
];

/** 隐藏拍照结局：曝光炸掉时，评论区只审判摄影，不再评价配方。 */
export const OVEREXPOSED_COMMENTS: string[] = [
  'Girl，杯子没翻车，测光翻了。',
  '曝光拉这么高，是想让高光区直接升天吗？',
  '饮料本人：我原本不是这个颜色。',
  '摄影老师看到直方图已经报警了。',
  'The highlights are fighting for their lives.',
  '白色不是氛围，是细节全没了。',
  'She served. The camera absolutely did not.',
  '建议把曝光滑杆从太阳表面拉回来。',
  '这张图唯一清晰的，是摄影事故本身。',
  'ISO probably entered witness protection.',
  '杯子挺好，下次换个人按快门。',
  '不是高调，是高光已经去世了。',
  '相机：细节？没听说过。',
  '滤镜救不了过曝，diva。',
];

/** 主事故之外的第二眼槽点：不绑定某一种配方，负责增加组合感。 */
export const EXTRA_JABS: string[] = [
  'Bruh，配方表每一行都在互相甩锅。',
  '不是不能喝，是没必要这么为难自己。',
  'Babe，这杯需要撤回，不是吸管。',
  '第一眼沉默，第二眼还是沉默。',
  'Respectfully，重开比解释快。',
  '它甚至有一种已经放弃公关的松弛感。',
  '看得出每种材料都来过，没看出谁负责。',
  '这一杯把「随便倒倒」拍成了证据。',
  'Nah，杯子都快替配方尴尬了。',
  '口味先不聊，秩序感已经失踪。',
  '这不是 fusion，这是互不相让。',
  '端上来之前，真的没有人拦一下吗？',
  '每个参数都很勇敢，合在一起就不好说了。',
  'I fear the recipe has left the chat.',
  '能感受到创作自由，尤其是自由过头的部分。',
  '这杯最稳定的成分是争议。',
  '挺完整的，完整地展示了问题。',
  '配方没有主次，评论区只能替它分。',
  '有些饮料适合慢慢品，这杯适合迅速复盘。',
  'Oh，原来比例也可以走抽象派。',
  '看完突然理解了标准配方存在的意义。',
  '可以喝，但人生还有别的选项。',
  '这杯不缺风味，缺的是调解员。',
  'No shade，只有一整片阴影。',
];

/** 像刚路过评论区的人顺手补的一刀，比主评论更口语、更短。 */
export const BYSTANDER_COMMENTS: string[] = [
  '路过，退了三步。',
  '谁喝谁写测评，我先不了。',
  '评论区比配方有层次。',
  '我妈问我为什么皱眉。',
  '划走了，又回来确认一眼。',
  '懂了，这就把量杯加回购物车。',
  '收藏了，放在避雷夹。',
  '本来渴，现在好了。',
  '我替冰块报个警。',
  '别吵，让杯子自己说。它不敢。',
  '前排提示：先看配方，再决定要不要共情。',
  '谢谢，今晚戒咖啡很成功。',
  '这条居然没有设置仅自己可见。',
  '看完顺手检查了一下自己的味觉。',
  '我没喝，但我有后怕。',
  '楼上都太委婉了。',
  '已转发给那个爱乱加糖浆的朋友。',
  '进来之前没想到会这么有教育意义。',
  '不是我的杯，我都想点 RESET。',
  '路人没有恶意，路人只是震撼。',
  '截图了，下次调配前先看一眼。',
  '刚想替它说话，看见比例又坐下了。',
  '好消息：很特别。',
  '坏消息：确实很特别。',
];

/**
 * 少量逆风与回复链。每条帖子最多混入一组：
 * 先有人试着圆场，再由另一位网友就杯子本身接住，不攻击发帖人。
 */
export const FAILURE_REPLY_THREADS: DialogueThread[] = [
  {
    text: '其实我觉得还挺有实验感的。',
    reply: '实验当然可以，报告标题记得写《失败原因》。',
  },
  {
    text: '别骂了，自己喜欢喝就行。',
    reply: '没骂人，骂的是杯子。是它先动手的。',
  },
  {
    text: '看着还好吧，可能只是照片色差。',
    reply: '色差今天背不了这么大的锅。',
  },
  {
    text: '至少这个配方很有创意。',
    reply: '创意和食欲今天没约上。',
  },
  {
    text: '我会喝诶，感觉很提神。',
    reply: '你喝的是提神，我们看的是警示教育。',
  },
  {
    text: '分层又不是所有饮料的标准。',
    reply: '对，但帖子标题写的是「完美分层」。',
  },
  {
    text: '说不定实际喝起来很好喝呢。',
    reply: '这杯最大的保护伞就是「说不定」。',
  },
  {
    text: '审美本来就很多元好吗。',
    reply: '同意。这杯也很多元：酸、苦、浑，一样没落。',
  },
  {
    text: '卖相差一点也不代表难喝吧。',
    reply: '合理，但楼主问的是「这张能发吗」。',
  },
  {
    text: '新手第一次已经很不错了。',
    reply: '第一次值得鼓励，第二次记得少倒半瓶。',
  },
  {
    text: '为什么评论区这么 mean？',
    reply: '因为配方先对味蕾 mean 了。',
  },
  {
    text: '我觉得像实验室特调，还挺高级。',
    reply: '高级到菜单需要附免责条款。',
  },
  {
    text: '大家要求也太高了吧。',
    reply: '是杯子自己报名参加颜值赛道的。',
  },
  {
    text: '不要只看颜值，味道才重要。',
    reply: '放心，配方比例也没逃过。',
  },
  {
    text: '果肉多一点不是挺健康的吗？',
    reply: '健康和用叉子喝咖啡是两件事。',
  },
  {
    text: '气泡多才爽吧，没毛病。',
    reply: '爽到杯盖需要工伤保险。',
  },
  {
    text: '咖啡浓一点才有灵魂。',
    reply: '灵魂有了，橙子没了。',
  },
  {
    text: '橙汁多一点明明很好喝。',
    reply: '那就坦荡地叫橙汁，别让美式挂名。',
  },
  {
    text: '糖多一点怎么了，我爱喝甜的。',
    reply: '没怎么，牙医只是提前关注了你。',
  },
  {
    text: '水多一点不是更清爽吗？',
    reply: '清爽到风味已经下班。',
  },
];

const GENERIC_FAILURE_REPLY_THREADS = FAILURE_REPLY_THREADS.filter((_, index) =>
  [0, 1, 2, 3, 4, 6, 7, 8, 9, 10, 11, 12, 13].includes(index),
);

/** 将会谈到具体原料的逆风评论限定在对应事故，避免随机组合语境穿帮。 */
export const FAILURE_REPLY_THREADS_BY_RESULT: Record<
  Exclude<ResultType, 'success'>,
  DialogueThread[]
> = {
  muddy_layer: [
    ...GENERIC_FAILURE_REPLY_THREADS,
    FAILURE_REPLY_THREADS[5],
    {
      text: '搅匀也有搅匀的好喝吧。',
      reply: '可以搅匀，但别再叫它分层成功。',
    },
    {
      text: '我觉得这种混色还挺自然。',
      reply: '自然，像暴雨后的河。',
    },
  ],
  sour_bitter: [
    ...GENERIC_FAILURE_REPLY_THREADS,
    {
      text: '酸一点才提神，我觉得没问题。',
      reply: '提神和牙根发紧还是有区别的。',
    },
    {
      text: '浅烘本来就有果酸啊。',
      reply: '有果酸，不是让酸味独占董事会。',
    },
    {
      text: '不爱甜的人应该会喜欢。',
      reply: '不爱甜，不等于爱受苦。',
    },
  ],
  too_sweet: [
    ...GENERIC_FAILURE_REPLY_THREADS,
    FAILURE_REPLY_THREADS[18],
    {
      text: '甜一点更像夏天嘛。',
      reply: '夏天也没有要求糖浆控股。',
    },
    {
      text: '喝咖啡加糖很正常吧。',
      reply: '正常，问题是这杯咖啡像糖的辅料。',
    },
  ],
  watery: [
    ...GENERIC_FAILURE_REPLY_THREADS,
    FAILURE_REPLY_THREADS[19],
    {
      text: '淡一点大口喝不是挺好吗？',
      reply: '当然，前提是大口还能喝到味。',
    },
    {
      text: '冰化了都这样，别太严格。',
      reply: '照片刚发，风味已经散场了。',
    },
  ],
  burnt_medicine: [
    ...GENERIC_FAILURE_REPLY_THREADS,
    {
      text: '深烘就是要苦一点才香。',
      reply: '苦可以，炭味没必要来全勤。',
    },
    {
      text: '过萃一点喝着更浓吧。',
      reply: '浓和涩不是同一个部门。',
    },
    {
      text: '这个颜色看着挺成熟的。',
      reply: '成熟到像需要按疗程服用。',
    },
  ],
  pulp_aquarium: [
    ...GENERIC_FAILURE_REPLY_THREADS,
    FAILURE_REPLY_THREADS[14],
    {
      text: '我就喜欢有果肉的，真材实料。',
      reply: '真材实料也不用每口都安排咀嚼题。',
    },
    {
      text: '多吃点纤维不好吗？',
      reply: '好，但我点的是咖啡，不是果肉沙拉。',
    },
  ],
  bubble_chaos: [
    ...GENERIC_FAILURE_REPLY_THREADS,
    FAILURE_REPLY_THREADS[15],
    {
      text: '气泡美式本来就该有很多泡。',
      reply: '有泡可以，不用演喷泉开幕式。',
    },
    {
      text: '等泡沫消了不就好了。',
      reply: '等它消完，冰也顺便退休了。',
    },
  ],
  pretty_but_bad: [
    ...GENERIC_FAILURE_REPLY_THREADS,
    {
      text: '拍照好看就已经赢一半了。',
      reply: '对，剩下一半正由味觉承担全部损失。',
    },
    {
      text: '这种饮料不就是为了出片吗？',
      reply: '出片可以，别让入口像付费彩蛋。',
    },
    {
      text: '至少摆在桌上很赏心悦目。',
      reply: '同意，建议继续摆着。',
    },
  ],
  coffee_overload: [
    ...GENERIC_FAILURE_REPLY_THREADS,
    FAILURE_REPLY_THREADS[16],
    {
      text: '美式当然要咖啡味重一点。',
      reply: '重一点可以，别让橙子只剩演职员表。',
    },
    {
      text: '浓缩多才值回票价。',
      reply: '这不是自助餐，不用把机器清空。',
    },
  ],
  orange_overload: [
    ...GENERIC_FAILURE_REPLY_THREADS,
    FAILURE_REPLY_THREADS[17],
    {
      text: '维 C 多一点不是更好吗？',
      reply: '营养很好，美式的席位没了。',
    },
    {
      text: '我本来就更喜欢橙汁味。',
      reply: '那你赢了，这杯几乎没让咖啡发言。',
    },
  ],
};

/** 成功帖也不全是夸夸：偶尔来一位挑刺的，再被评论区接回去。 */
export const SUCCESS_SIDE_COMMENTS: string[] = [
  'Okay，这杯确实有点东西。',
  '本来想挑刺，放大看完闭麦了。',
  'Bruh，边界干净得像开了参考线。',
  '谁懂，这个颜色真的很 editorial。',
  'Babe，配方先放一下，杯子链接呢？',
  '今天评论区难得不用做急救。',
  'No notes. 下一杯照这个来。',
  '这杯端上来，我会先拍八十张。',
  '有门店 campaign visual 那味了。',
  '橙汁和咖啡终于学会和平共处。',
  '放大检查过了，still serving。',
  '这一杯可以收进 moodboard。',
];

export const SUCCESS_REPLY_THREADS: DialogueThread[] = [
  {
    text: '也就普通分层吧，至于吗。',
    reply: '你先倒一杯这么普通的，我再把赞删了。',
  },
  {
    text: '感觉都是滤镜加成。',
    reply: '滤镜能修色，修不了这条边界，babe。',
  },
  {
    text: '看着好又不代表好喝。',
    reply: '正确，但看着好已经赢了这条评论。',
  },
  {
    text: '门店随便一杯不都这样？',
    reply: '地址发来，don’t gatekeep。',
  },
  {
    text: '冰是不是有点多了。',
    reply: '冰是结构，不是群演。Let her work。',
  },
  {
    text: '这有什么技术含量。',
    reply: '没技术含量的话，你的作品呢？',
  },
  {
    text: '拍得好看而已，喝起来还不是咖啡。',
    reply: '是咖啡，还顺便比你的评论上镜。',
  },
  {
    text: '我觉得下面那层颜色太亮了。',
    reply: '橙C不亮，难道走水泥灰？',
  },
];

/** 过曝结局仍然只聊摄影；路人和回复链也不评价饮料配方。 */
export const PHOTO_BYSTANDER_COMMENTS: string[] = [
  '路过，被高光晃回来了。',
  '我把屏幕亮度调低了，没用。',
  '这张图建议戴墨镜观看。',
  '直方图已经挤在右边开会。',
  '先别调饮料，先调曝光。',
  '截图给摄影群了，大家都醒了。',
  '主体还在吗？我只看见光。',
  '相机今天拒绝保留证据。',
  '路人没有恶意，路人只是睁不开眼。',
  '高光：感谢本次全额放飞。',
  '这不是氛围灯，这是审讯灯。',
  '下一张记得给细节留个座位。',
];

export const PHOTO_REPLY_THREADS: DialogueThread[] = [
  {
    text: '过曝一点也挺有氛围的。',
    reply: '氛围不是让杯子原地蒸发。',
  },
  {
    text: '白一点看着更干净吧。',
    reply: '这是干净到像没拍。',
  },
  {
    text: '可能只是手机自动 HDR。',
    reply: 'HDR：这口锅我不背。',
  },
  {
    text: '至少主体够亮，很醒目。',
    reply: '主体都快亮成背景了。',
  },
  {
    text: '后期拉一下应该能救。',
    reply: '高光细节都火化了，拿什么拉？',
  },
  {
    text: '我还蛮喜欢这种奶油感的。',
    reply: '这是传感器投降感。',
  },
  {
    text: '是不是屏幕亮度的问题？',
    reply: '我关了屏幕，它在记忆里还亮着。',
  },
  {
    text: '拍饮料就是要通透一点。',
    reply: '通透和透明消失，中间还隔着测光。',
  },
  {
    text: '这也没到翻车的程度吧。',
    reply: '杯子轮廓都在申请失踪了。',
  },
  {
    text: '感觉很像杂志的高调摄影。',
    reply: '杂志会高调，不会高光全无。',
  },
];

export const OVEREXPOSED_TITLES: string[] = [
  '杯子没翻车，曝光先飞了',
  '本来挺好看的，拍完不认识了',
  '第一次拍饮料，灯是不是太近了',
  '相机说：细节不重要',
  '今天的高光，物理意义上的',
];

export const USERNAMES: string[] = [
  '@citrus.divaa',
  '@espresso_heaux',
  '@on_ice_daily',
  '@acid.queen',
  '@bar_back_hero',
  '@orange.c.archives',
  '@layered.and.lost',
  '@chrome.tonic',
  '@slow_pour_society',
  '@mix.mother',
];

export const COMMENTER_USERNAMES: string[] = [
  '@citrus.watcher',
  '@icecoldtake',
  '@layer.police',
  '@oatmilkheiress',
  '@deco.snob',
  '@espresso.dept',
  '@glass.half.hung',
  '@tangy.tanya',
  '@ratio.receipts',
  '@pour.decisions',
  '@pulp.fictional',
  '@flash.on.main',
  '@nofoam.zone',
  '@sip.sideeye',
  '@beanspill.daily',
  '@tonic.clash',
];

export const LIKES_RANGE: [number, number] = [237, 48210];
