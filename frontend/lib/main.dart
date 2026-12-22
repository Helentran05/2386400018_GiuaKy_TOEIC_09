import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:math' as math;
import 'package:flutter/material.dart';

const blue = Color(0xff2563eb);
const bg = Color(0xfff8fafc);
const ink = Color(0xff0f172a);
const muted = Color(0xff64748b);
const line = Color(0xffe2e8f0);
const pale = Color(0xffeef0ff);
const green = Color(0xff10b981);
const red = Color(0xffef4444);
const amber = Color(0xfff59e0b);
const mint = Color(0xffecfdf5);
const rose = Color(0xffffedeb);
const cream = Color(0xfffffbeb);

typedef Json = Map<String, dynamic>;
int numOf(dynamic v) => v is num ? v.toInt() : int.tryParse('$v') ?? 0;
String str(dynamic v) => v?.toString() ?? '';
List<Json> rows(dynamic data) => (data as List).map((e) => Map<String, dynamic>.from(e as Map)).toList();
String clock(int s) => '${(s ~/ 60).toString().padLeft(2, '0')}:${(s % 60).toString().padLeft(2, '0')}';
String partName(int p) => p == 5 ? 'Incomplete Sentences' : p == 6 ? 'Text Completion' : 'Reading Comprehension';
int displayed(Json q) => 100 + numOf(q['DisplayOrder']);

String remapReferences(String text, Iterable<Json> group) {
  final mapping = <int, int>{
    for (final q in group)
      numOf(q['QuestionNo']): displayed(q),
  };

  String convert(String value) {
    final n = int.tryParse(value);
    return mapping[n]?.toString() ?? value;
  }

  var result = text.replaceAllMapped(
    RegExp(r'\b(Questions?\s+)(\d{3})(\s*[-–—]\s*(\d{3}))?',
        caseSensitive: false),
    (m) {
      final first = convert(m.group(2)!);
      final last = m.group(4);
      return '${m.group(1)}$first${last == null ? "" : "-${convert(last)}"}';
    },
  );

  result = result.replaceAllMapped(
    RegExp(r'([-_]{2,}\s*\(\s*)(\d{3})(\s*\))'),
    (m) => '${m.group(1)}${convert(m.group(2)!)}${m.group(3)}',
  );

  return result;
}

class ApiError implements Exception {
  final int status;
  final String message;
  ApiError(this.status, this.message);
  @override String toString() => message;
}

class Api {
  static const base = String.fromEnvironment('API_BASE', defaultValue: 'http://127.0.0.1:8000/api/v1');
  static Future<dynamic> request(String method, String path, [Json? body]) async {
    final client = HttpClient()..connectionTimeout = const Duration(seconds: 10);
    try {
      final req = await client.openUrl(method, Uri.parse('$base$path')).timeout(const Duration(seconds: 15));
      req.headers.set(HttpHeaders.acceptHeader, 'application/json');
      if (body != null) {
        req.headers.contentType = ContentType.json;
        req.write(jsonEncode(body));
      }
      final res = await req.close().timeout(const Duration(seconds: 20));
      final raw = await res.transform(utf8.decoder).join().timeout(const Duration(seconds: 20));
      dynamic value;
      try { value = jsonDecode(raw); } catch (_) { throw ApiError(res.statusCode, 'Máy chủ trả dữ liệu không hợp lệ (HTTP ${res.statusCode}).'); }
      if (res.statusCode < 200 || res.statusCode >= 300) {
        throw ApiError(res.statusCode, value is Map ? str(value['detail'] ?? 'HTTP ${res.statusCode}') : 'HTTP ${res.statusCode}');
      }
      return value;
    } on SocketException {
      throw ApiError(0, 'Không kết nối được máy chủ. Kiểm tra backend và adb reverse.');
    } on TimeoutException {
      throw ApiError(0, 'Kết nối quá thời gian. Vui lòng kiểm tra máy chủ.');
    } finally { client.close(force: true); }
  }
  static Future<Json> get(String path) async => Map<String,dynamic>.from(await request('GET',path) as Map);
  static Future<Json> post(String path,[Json? body]) async => Map<String,dynamic>.from(await request('POST',path,body) as Map);
}

void main() => runApp(const ToeicApp());
class ToeicApp extends StatelessWidget {
  const ToeicApp({super.key});
  @override Widget build(BuildContext context) => MaterialApp(
    title: 'TOEIC Exam', debugShowCheckedModeBanner: false,
    theme: ThemeData(fontFamily: 'Inter', useMaterial3:true, colorScheme: ColorScheme.fromSeed(seedColor: blue, primary:blue, surface:Colors.white),
      scaffoldBackgroundColor:bg, appBarTheme: const AppBarTheme(backgroundColor:Colors.white, foregroundColor:ink, surfaceTintColor:Colors.transparent, elevation:0, titleTextStyle:TextStyle(color:ink,fontSize:18,fontWeight:FontWeight.w700)),
      textTheme: const TextTheme(bodyMedium: TextStyle(color:ink,fontSize:14,height:1.45), bodySmall:TextStyle(color:muted,fontSize:12,height:1.4)),
      filledButtonTheme: FilledButtonThemeData(style:FilledButton.styleFrom(backgroundColor:blue, foregroundColor:Colors.white, minimumSize:const Size(0,44), shape:RoundedRectangleBorder(borderRadius:BorderRadius.circular(10)), padding:const EdgeInsets.symmetric(horizontal:12))),
      outlinedButtonTheme: OutlinedButtonThemeData(style:OutlinedButton.styleFrom(foregroundColor:blue, minimumSize:const Size(0,44), side:const BorderSide(color:line),shape:RoundedRectangleBorder(borderRadius:BorderRadius.circular(10)),padding:const EdgeInsets.symmetric(horizontal:10))),
      inputDecorationTheme: InputDecorationTheme(filled:true,fillColor:Colors.white, contentPadding:const EdgeInsets.symmetric(horizontal:14,vertical:12),border:OutlineInputBorder(borderRadius:BorderRadius.circular(10),borderSide:const BorderSide(color:line)),enabledBorder:OutlineInputBorder(borderRadius:BorderRadius.circular(10),borderSide:const BorderSide(color:line))),
    ), home:const HomePage());
}

Widget panel(Widget child,{Color color=Colors.white,Color border=line,EdgeInsets padding=const EdgeInsets.all(16)}) => Container(padding:padding,decoration:BoxDecoration(color:color,border:Border.all(color:border),borderRadius:BorderRadius.circular(12)),child:child);
Widget label(String s,{Color color=muted,double size=12,FontWeight weight=FontWeight.w500})=>Text(s,style:TextStyle(color:color,fontSize:size,fontWeight:weight));
Widget heading(String s,{double size=18})=>Text(s,style:TextStyle(color:ink,fontSize:size,fontWeight:FontWeight.w700,height:1.25));
Widget chip(String s,{Color color=pale,Color fg=blue})=>Container(padding:const EdgeInsets.symmetric(horizontal:9,vertical:5),decoration:BoxDecoration(color:color,borderRadius:BorderRadius.circular(6)),child:label(s,color:fg,weight:FontWeight.w600));
Widget iconText(IconData icon,String s,{Color color=muted})=>Row(mainAxisSize:MainAxisSize.min,children:[Icon(icon,size:16,color:color),const SizedBox(width:5),Flexible(child:label(s,color:color))]);
Widget footer(Widget child)=>SafeArea(top:false,child:Container(padding:const EdgeInsets.fromLTRB(12,10,12,10),decoration:const BoxDecoration(color:Colors.white,border:Border(top:BorderSide(color:line))),child:child));
Widget errorView(Object e,VoidCallback retry)=>Center(child:Padding(padding:const EdgeInsets.all(24),child:Column(mainAxisSize:MainAxisSize.min,children:[const Icon(Icons.cloud_off_outlined,size:42,color:muted),const SizedBox(height:12),Text('$e',textAlign:TextAlign.center),const SizedBox(height:14),FilledButton(onPressed:retry,child:const Text('Thử lại'))])));
void notice(BuildContext c,Object e)=>ScaffoldMessenger.of(c).showSnackBar(SnackBar(content:Text('$e')));
Future<void> open(BuildContext c,Widget page)=>Navigator.of(c).push<void>(MaterialPageRoute(builder:(_)=>page));

class HomePage extends StatefulWidget {
  const HomePage({super.key});
  @override State<HomePage> createState()=>_HomeState();
}
class _HomeState extends State<HomePage> {
  List<Json> exams=[]; String query=''; bool loading=true; Object? error;
  @override void initState(){super.initState();load();}
  Future<void> load() async {
    setState((){loading=true;error=null;});
    try {final list=rows(await Api.request('GET','/student/exams')); if(mounted)setState(()=>exams=list);}
    catch(e){if(mounted)setState(()=>error=e);}
    finally{if(mounted)setState(()=>loading=false);}
  }
  @override Widget build(BuildContext context){
    final visible=exams.where((e)=>str(e['Title']).toLowerCase().contains(query.toLowerCase())).toList();
    return Scaffold(appBar:AppBar(title:Row(children:[Container(width:38,height:38,decoration:BoxDecoration(color:blue,borderRadius:BorderRadius.circular(11)),child:const Icon(Icons.menu_book_rounded,color:Colors.white)),const SizedBox(width:10),Column(crossAxisAlignment:CrossAxisAlignment.start,children:[heading('TOEIC Exam',size:17),label('Luyện thi Reading')])]),actions:[IconButton(tooltip:'Tải lại đề thi',onPressed:loading?null:load,icon:const Icon(Icons.refresh))]),
      body:loading?const Center(child:CircularProgressIndicator()):error!=null?errorView(error!,load):RefreshIndicator(onRefresh:load,child:ListView(padding:const EdgeInsets.all(16),children:[
        label('Xin chào,'),const SizedBox(height:4),heading('Sinh viên',size:24),const SizedBox(height:6),label('Chọn một đề thi đã được giảng viên xuất bản để bắt đầu luyện tập.',size:14),
        const SizedBox(height:20),TextField(onChanged:(s)=>setState(()=>query=s),decoration:const InputDecoration(prefixIcon:Icon(Icons.search),hintText:'Tìm kiếm đề thi (VD: ETS Test 09)...')),
        const SizedBox(height:22),Row(children:[Expanded(child:heading('Đề thi đã xuất bản',size:16)),label('${visible.length} đề thi')]),const SizedBox(height:12),
        if(visible.isEmpty) panel(const Text('Không có đề thi phù hợp.')),
        for(int i=0;i<visible.length;i++) ...[examCard(visible[i],i==0),const SizedBox(height:12)],
      ])));
  }
  Widget examCard(Json exam,bool latest)=>panel(Column(crossAxisAlignment:CrossAxisAlignment.start,children:[
    Row(children:[if(latest)chip('Mới nhất',color:mint,fg:const Color(0xff047857)),const Spacer(),const Icon(Icons.description_outlined,color:blue,size:20)]),
    const SizedBox(height:5),heading(str(exam['Title']),size:17),const SizedBox(height:12),Wrap(spacing:14,children:[iconText(Icons.library_books_outlined,'${exam['QuestionCount']} câu'),iconText(Icons.schedule,'${exam['DurationMinutes']} phút')]),const SizedBox(height:12),
    Wrap(spacing:6,children:[for(final p in [5,6,7])chip('Part $p',color:bg,fg:muted)]),const SizedBox(height:16),
    Row(children:[Expanded(child:OutlinedButton(onPressed:()=>open(context,DetailPage(exam:exam)),child:const Text('Chi tiết'))),const SizedBox(width:8),Expanded(child:FilledButton(onPressed:()=>open(context,DetailPage(exam:exam)),child:const Text('Bắt đầu thi')))])
  ]));
}

class DetailPage extends StatefulWidget {
  final Json exam; const DetailPage({super.key,required this.exam});
  @override State<DetailPage> createState()=>_DetailState();
}
class _DetailState extends State<DetailPage>{
  final name=TextEditingController(); bool busy=false; final form=GlobalKey<FormState>();
  @override void dispose(){name.dispose();super.dispose();}
  Future<void> start() async {
    if(!form.currentState!.validate())return;
    setState(()=>busy=true);
    try {
      final s=await Api.post('/exams/${widget.exam['ExamId']}/start',{'student_name':name.text.trim()});
      if(!mounted)return;
      Navigator.pushReplacement(context,MaterialPageRoute(builder:(_)=>ExamPage(start:s)));
    }catch(e){if(mounted)notice(context,e);}
    finally{if(mounted)setState(()=>busy=false);}
  }
  @override Widget build(BuildContext context)=>Scaffold(appBar:AppBar(title:const Text('Chi tiết đề thi')),bottomNavigationBar:footer(FilledButton(onPressed:busy?null:start,child:Text(busy?'Đang tạo lượt thi...':'▶  Bắt đầu làm bài'))),body:Form(key:form,child:ListView(padding:const EdgeInsets.all(16),children:[
    panel(Column(crossAxisAlignment:CrossAxisAlignment.start,children:[chip('TOEIC Reading'),const SizedBox(height:8),heading(str(widget.exam['Title']),size:22),const SizedBox(height:16),Row(children:[Expanded(child:metric('Tổng số câu hỏi','${widget.exam['QuestionCount']} câu',pale,blue)),const SizedBox(width:8),Expanded(child:metric('Thời gian làm bài','${widget.exam['DurationMinutes']} phút',bg,ink))])])),
    const SizedBox(height:12),panel(Column(crossAxisAlignment:CrossAxisAlignment.start,children:[heading('Cấu trúc đề thi',size:16),for(final p in [5,6,7])...[
      const SizedBox(height:12),Row(children:[Expanded(child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[Text('Part $p — ${partName(p)}',style:const TextStyle(fontWeight:FontWeight.w600,fontSize:13)),label(p==5?'Từ câu 101 đến 130':p==6?'Từ câu 131 đến 146':'Từ câu 147 đến 200')])),chip(p==5?'30 câu':p==6?'16 câu':'54 câu',color:bg,fg:ink)]),if(p!=7)const Divider(color:line)]])),
    const SizedBox(height:12),panel(Column(crossAxisAlignment:CrossAxisAlignment.start,children:[heading('Hướng dẫn làm bài',size:16),const SizedBox(height:10),for(final s in ['Mỗi câu chỉ được chọn một đáp án.','Có thể thay đổi hoặc hủy lựa chọn bất kỳ lúc nào trước khi nộp bài.','Bài thi tự kết thúc khi hết thời gian.']) Padding(padding:const EdgeInsets.only(bottom:8),child:Row(crossAxisAlignment:CrossAxisAlignment.start,children:[const Icon(Icons.check_circle_outline,color:blue,size:17),const SizedBox(width:8),Expanded(child:label(s,size:13))]))])),
    const SizedBox(height:12),panel(Column(crossAxisAlignment:CrossAxisAlignment.start,children:[heading('Họ và tên sinh viên',size:14),const SizedBox(height:8),TextFormField(controller:name,maxLength:100,validator:(s)=>s==null||s.trim().isEmpty?'Vui lòng nhập họ và tên':null,decoration:const InputDecoration(hintText:'Nhập họ và tên',counterText:'')),const SizedBox(height:6),label('Thông tin dùng để ghi nhận kết quả làm bài.')])),
  ])));
}
Widget metric(String title,String value,Color color,Color fg)=>Container(padding:const EdgeInsets.all(10),decoration:BoxDecoration(color:color,borderRadius:BorderRadius.circular(8)),child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[label(title),const SizedBox(height:4),Text(value,style:TextStyle(color:fg,fontSize:16,fontWeight:FontWeight.w700))]));

class ExamPage extends StatefulWidget{
  final Json start; const ExamPage({super.key,required this.start});
  @override State<ExamPage> createState()=>_ExamState();
}
class _ExamState extends State<ExamPage>{
  List<Json> questions=[],passages=[],groups=[],parts=[];
  int index=0,remaining=0,passageIndex=0,autoRetries=0;
  bool loading=true,saving=false,submitting=false,collapsed=false,finished=false,checking=false,autoFailed=false;
  Object? error;
  Timer? timer; final watch=Stopwatch(); int serverSeconds=0;
  final scroll=ScrollController();
  int get id=>numOf(widget.start['attempt_id']);
  int get answered=>questions.where((q)=>q['SelectedAnswerId']!=null).length;
  int get unanswered=>questions.length-answered;
  @override void initState(){super.initState();remaining=numOf(widget.start['remaining_seconds']);load();}
  @override void dispose(){timer?.cancel();scroll.dispose();super.dispose();}
  Future<void> load() async{
    setState((){loading=true;error=null;});
    try{
      final data=await Api.get('/attempts/$id/questions');
      if(!mounted)return;
      setState((){
        questions=rows(data['questions']);passages=rows(data['passages']);groups=rows(data['groups']);parts=rows(data['parts']);
        serverSeconds=numOf(data['remaining_seconds']);remaining=serverSeconds;watch..reset()..start();
        index=math.min(index,math.max(0,questions.length-1));loading=false;
      });
      timer?.cancel();timer=Timer.periodic(const Duration(seconds:1),(_)=>tick());
    }catch(e){
      if(!mounted)return;
      setState((){error=e;loading=false;});
      if(e is ApiError && e.status==409) await finish(auto:true);
    }
  }
  void tick(){
    if(!mounted||finished)return;
    final next=math.max(0,serverSeconds-watch.elapsed.inSeconds);
    if(next!=remaining)setState(()=>remaining=next);
    if(next==0&&!saving&&!submitting&&!checking&&!autoFailed)finish(auto:true);
  }
  void move(int i){
    if(i<0||i>=questions.length||saving||submitting)return;
    final changed=questions[index]['GroupId']!=questions[i]['GroupId'];
    setState((){index=i;if(changed){passageIndex=0;collapsed=false;}});
    if(scroll.hasClients)scroll.jumpTo(0);
  }
  Future<void> choose(Json q,int? value) async{
    if(saving||submitting||remaining<=0)return;
    setState(()=>saving=true);
    try{
      final data=await Api.request('PUT','/attempts/$id/answers/${q['QuestionId']}',{'answer_id':value}) as Map;
      if(mounted)setState(()=>q['SelectedAnswerId']=data['selected_answer_id']);
    }catch(e){if(mounted){notice(context,e);if(e is ApiError&&e.status==409){setState(()=>remaining=0);}}}
    finally{if(mounted)setState(()=>saving=false);}
    if(mounted&&remaining==0)await finish(auto:true);
  }
  Future<void> finish({required bool auto}) async{
    if(submitting||checking||finished||saving)return;
    setState((){submitting=true;autoFailed=false;});
    try{
      final result=auto?await Api.get('/attempts/$id/result'):await Api.post('/attempts/$id/submit');
      if(!mounted)return;
      finished=true;timer?.cancel();
      if(numOf(result['status'])==2){
        await showDialog<void>(context:context,barrierDismissible:false,builder:(c)=>AlertDialog(icon:const Icon(Icons.timer_off_outlined,color:red,size:40),title:const Text('Hết thời gian làm bài'),content:const Text('Bài thi đã kết thúc. Hệ thống đã tính kết quả từ các đáp án được lưu.'),actions:[FilledButton(onPressed:()=>Navigator.pop(c),child:const Text('Xem kết quả bài thi'))]));
      }
      if(mounted)Navigator.of(context).pushAndRemoveUntil(MaterialPageRoute(builder:(_)=>ResultPage(result:result)),(r)=>r.isFirst);
    }catch(e){
      if(!mounted)return;
      if(auto && e is ApiError && e.status==409 && remaining==0 && autoRetries<4){
        autoRetries++;
        // Server clock is authoritative; retry briefly rather than submit early.
        setState(()=>checking=true);
        Future.delayed(const Duration(seconds:3),(){if(mounted&&!finished){setState(()=>checking=false);finish(auto:true);}});
      }else{
        setState(()=>autoFailed=auto);notice(context,e);
      }
    }finally{if(mounted&&!finished)setState(()=>submitting=false);}
  }
  Future<void> confirm() async{
    if(saving||submitting||remaining<=0)return;
    final yes=await showDialog<bool>(context:context,builder:(c)=>AlertDialog(
      title:Row(children:[const Icon(Icons.check_circle_outline,color:blue),const SizedBox(width:8),const Expanded(child:Text('Xác nhận nộp bài',style:TextStyle(fontSize:19)))]),
      content:Column(mainAxisSize:MainAxisSize.min,crossAxisAlignment:CrossAxisAlignment.start,children:[label(str(widget.start['title'])),const SizedBox(height:12),Row(children:[Expanded(child:metric('Tổng số câu hỏi','${questions.length} câu',bg,ink)),const SizedBox(width:8),Expanded(child:metric('Thời gian còn lại',clock(remaining),pale,blue))]),const SizedBox(height:8),Row(children:[Expanded(child:metric('Đã trả lời','$answered câu',mint,green)),const SizedBox(width:8),Expanded(child:metric('Chưa trả lời','$unanswered câu',cream,const Color(0xffa16207)))]),const SizedBox(height:12),if(unanswered>0)panel(Text('Bạn vẫn còn $unanswered câu chưa trả lời. Bạn có chắc muốn nộp bài không?'),color:cream,border:amber)]),
      actions:[TextButton(onPressed:()=>Navigator.pop(c,false),child:const Text('Tiếp tục làm bài')),FilledButton(onPressed:()=>Navigator.pop(c,true),child:const Text('Xác nhận nộp bài'))]));
    if(yes==true&&mounted)await finish(auto:false);
  }
  Future<void> list() async{
    if(saving||submitting)return;
    final selected=await Navigator.push<int>(context,MaterialPageRoute(builder:(_)=>QuestionList(questions:questions,index:index,remaining:()=>remaining,title:str(widget.start['title']))));
    if(!mounted)return;
    if(selected==-1){await confirm();}else if(selected!=null){move(selected);}
  }
  @override Widget build(BuildContext context){
    if(loading||error!=null||questions.isEmpty){
      return Scaffold(appBar:AppBar(title:const Text('Làm bài thi')),body:loading||submitting?const Center(child:CircularProgressIndicator()):errorView(error??'Không có câu hỏi.',load));
    }
    final q=questions[index],part=numOf(q['Part']);
    final blocked=saving||submitting||remaining==0;
    final gp=passages.where((p)=>p['GroupId']==q['GroupId']).toList();
    final gq=questions.where((p)=>p['GroupId']!=null&&p['GroupId']==q['GroupId']).toList();
    final group=groups.where((p)=>p['GroupId']==q['GroupId']).toList();
    final passageTitle=gq.isEmpty?'Đoạn văn':'Đoạn văn (${displayed(gq.first)}–${displayed(gq.last)})';
    final direction=parts.where((p)=>numOf(p['Part'])==part).toList();
    return PopScope(canPop:finished,child:Scaffold(
      appBar:PreferredSize(preferredSize:const Size.fromHeight(76),child:SafeArea(bottom:false,child:ColoredBox(color:Colors.white,child:Column(children:[
        Padding(padding:const EdgeInsets.fromLTRB(12,8,12,8),child:Row(children:[Expanded(child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[Text(str(widget.start['title']),maxLines:1,overflow:TextOverflow.ellipsis,style:const TextStyle(fontWeight:FontWeight.w600,fontSize:13)),Wrap(spacing:8,children:[iconText(Icons.schedule,clock(remaining),color:remaining<=60?red:remaining<=300?const Color(0xffb45309):blue),label('$answered/${questions.length} câu')])])),IconButton(tooltip:'Danh sách câu hỏi',onPressed:blocked?null:list,icon:const Icon(Icons.grid_view_rounded)),FilledButton(onPressed:blocked?null:confirm,child:const Text('Nộp bài'))])),
        LinearProgressIndicator(value:answered/questions.length,backgroundColor:line,color:remaining<=60?red:blue,minHeight:3),
      ])))),
      bottomNavigationBar:footer(Row(children:[
        Expanded(child:OutlinedButton(onPressed:blocked||index==0?null:()=>move(index-1),child:const Text('‹ Câu trước',maxLines:1))),
        const SizedBox(width:6),Expanded(child:OutlinedButton(onPressed:blocked?null:list,child:const Text('Danh sách',maxLines:1))),
        const SizedBox(width:6),Expanded(child:FilledButton(onPressed:remaining==0?(autoFailed?()=>finish(auto:true):null):blocked?null:index==questions.length-1?confirm:()=>move(index+1),child:Text(remaining==0?'Kết quả':index==questions.length-1?'Nộp bài':'Câu tiếp ›',maxLines:1))),
      ])),
      body:ListView(controller:scroll,padding:const EdgeInsets.all(12),children:[
        if(remaining<=300)...[panel(Row(crossAxisAlignment:CrossAxisAlignment.start,children:[Icon(Icons.warning_amber_rounded,color:remaining<=60?red:amber),const SizedBox(width:8),Expanded(child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[heading(remaining==0?'Hết thời gian làm bài':'Sắp hết thời gian làm bài',size:15),label(remaining==0?'Đang kiểm tra kết quả từ máy chủ.':'Vui lòng kiểm tra các câu hỏi chưa trả lời.',color:const Color(0xff9a3412))]))]),color:cream,border:amber),const SizedBox(height:10)],
        if(remaining==0&&(autoFailed||!submitting))OutlinedButton(onPressed:submitting||checking?null:()=>finish(auto:true),child:const Text('Kiểm tra kết quả')),
        Row(children:[chip('Part $part'),const Spacer(),label('Câu ${displayed(q)} / 200')]),const SizedBox(height:10),
        if(direction.isNotEmpty&&str(direction.first['Directions']).isNotEmpty) ...[ExpansionTile(tilePadding:EdgeInsets.zero,title:label('Hướng dẫn Part $part',color:blue),children:[Padding(padding:const EdgeInsets.only(bottom:12),child:Text(str(direction.first['Directions']))) ]),const SizedBox(height:4)],
        if(gp.isNotEmpty)...[
          panel(Column(crossAxisAlignment:CrossAxisAlignment.start,children:[
            Row(children:[Expanded(child:heading(passageTitle,size:14)),TextButton(onPressed:()=>setState(()=>collapsed=!collapsed),child:Text(collapsed?'Mở rộng':'Thu gọn'))]),
            if(!collapsed)...[
              if(group.isNotEmpty&&str(group.first['Instruction']).isNotEmpty)Padding(padding:const EdgeInsets.only(bottom:8),child:label(remapReferences(str(group.first['Instruction']), gq))),
              if(gp.length>1)Wrap(spacing:4,children:[for(int j=0;j<gp.length;j++)ChoiceChip(label:Text('Bài đọc ${j+1}'),selected:passageIndex==j,onSelected:(_)=>setState(()=>passageIndex=j))]),
              const SizedBox(height:8),SelectableText(remapReferences(str(gp[math.min(passageIndex,gp.length-1)]['PassageText']), gq),style:const TextStyle(fontSize:15,height:1.6,color:ink)),
            ]
          ]),padding:const EdgeInsets.all(12)),const SizedBox(height:12),
        ],
        if(gq.length>1)Wrap(spacing:5,children:[for(final item in gq)ActionChip(label:Text('${displayed(item)}',style:TextStyle(color:item==q?Colors.white:ink)),backgroundColor:item==q?blue:item['SelectedAnswerId']!=null?mint:Colors.white,onPressed:blocked?null:()=>move(questions.indexOf(item)))]),
        const SizedBox(height:8),panel(Column(crossAxisAlignment:CrossAxisAlignment.start,children:[Text('Question ${displayed(q)}:',style:const TextStyle(fontSize:16,color:blue,fontWeight:FontWeight.w700)),const SizedBox(height:8),Text(str(q['Content']),style:const TextStyle(fontSize:16,height:1.5))])),const SizedBox(height:12),
        for(final option in rows(q['Answers']))...[
          optionTile(option,selected:q['SelectedAnswerId']==option['AnswerId'],onTap:blocked?null:()=>choose(q,q['SelectedAnswerId']==option['AnswerId']?null:numOf(option['AnswerId']))),const SizedBox(height:9),
        ],
        Row(children:[Expanded(child:label(saving?'Đang lưu đáp án...':'Nhấn lại đáp án đang chọn để hủy lựa chọn.')),if(q['SelectedAnswerId']!=null)TextButton(onPressed:blocked?null:()=>choose(q,null),child:const Text('Hủy lựa chọn'))]),
      ]),
    ));
  }
}
Widget optionTile(Json option,{required bool selected,VoidCallback? onTap,Color? reviewColor,String? badge}){
  final tint=reviewColor??(selected?blue:muted);
  return Material(color:reviewColor==green?mint:reviewColor==red?rose:selected?pale:Colors.white,borderRadius:BorderRadius.circular(12),child:InkWell(borderRadius:BorderRadius.circular(12),onTap:onTap,child:Container(padding:const EdgeInsets.all(14),decoration:BoxDecoration(border:Border.all(color:selected||reviewColor!=null?tint:line,width:selected?1.8:1),borderRadius:BorderRadius.circular(12)),child:Row(children:[CircleAvatar(radius:16,backgroundColor:selected||reviewColor!=null?tint:bg,child:Text(str(option['OptionKey']),style:TextStyle(fontWeight:FontWeight.w700,color:selected||reviewColor!=null?Colors.white:ink))),const SizedBox(width:12),Expanded(child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[Text(str(option['Content']),style:const TextStyle(fontSize:15)),if(badge!=null)label(badge,color:tint)]))]))));
}

class QuestionList extends StatelessWidget{
  final List<Json> questions;final int index;final int Function() remaining;final String title;
  const QuestionList({super.key,required this.questions,required this.index,required this.remaining,required this.title});
  @override Widget build(BuildContext context){
    final count=questions.where((q)=>q['SelectedAnswerId']!=null).length;
    return Scaffold(appBar:AppBar(title:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[heading('Danh sách câu hỏi',size:17),label(title)]),actions:[Padding(padding:const EdgeInsets.only(right:10),child:StreamBuilder<int>(initialData:remaining(),stream:Stream.periodic(const Duration(seconds:1),(_)=>remaining()),builder:(c,s)=>label(clock(s.data??remaining()),color:blue,weight:FontWeight.w700)))]),bottomNavigationBar:footer(Row(children:[Expanded(child:OutlinedButton(onPressed:()=>Navigator.pop(context),child:const Text('Tiếp tục làm bài'))),const SizedBox(width:8),Expanded(child:FilledButton(onPressed:()=>Navigator.pop(context,-1),child:const Text('Nộp bài')))])),body:ListView(padding:const EdgeInsets.all(14),children:[
      Row(children:[Expanded(child:metric('Đã trả lời','$count',mint,green)),const SizedBox(width:8),Expanded(child:metric('Chưa trả lời','${questions.length-count}',bg,ink))]),
      const SizedBox(height:12),Wrap(spacing:12,children:[iconText(Icons.circle,'Đã trả lời',color:green),iconText(Icons.circle,'Chưa trả lời'),iconText(Icons.circle,'Đang xem',color:blue)]),
      for(final p in [5,6,7])...[
        const SizedBox(height:18),heading('Part $p (Câu ${p==5?'101–130':p==6?'131–146':'147–200'})',size:16),const SizedBox(height:8),
        LayoutBuilder(builder:(context,c){
          final items=questions.where((q)=>numOf(q['Part'])==p).toList();
          return Wrap(spacing:6,runSpacing:6,children:[for(final q in items)SizedBox(width:(c.maxWidth-24)/5,height:42,child:Material(color:questions.indexOf(q)==index?blue:q['SelectedAnswerId']!=null?mint:Colors.white,borderRadius:BorderRadius.circular(7),child:InkWell(borderRadius:BorderRadius.circular(7),onTap:()=>Navigator.pop(context,questions.indexOf(q)),child:Center(child:Text('${displayed(q)}',style:TextStyle(color:questions.indexOf(q)==index?Colors.white:q['SelectedAnswerId']!=null?const Color(0xff047857):ink,fontWeight:FontWeight.w600,fontSize:13))))))]);
        }),
      ]
    ]));
  }
}

class ResultPage extends StatelessWidget{
  final Json result; const ResultPage({super.key,required this.result});
  String duration(){
    final a=DateTime.tryParse(str(result['started_at'])),b=DateTime.tryParse(str(result['submitted_at']));
    if(a==null||b==null)return '—';
    final d=b.difference(a);return '${d.inMinutes} phút ${d.inSeconds.remainder(60)} giây';
  }
  @override Widget build(BuildContext context){
    final correct=numOf(result['correct_count']),wrong=numOf(result['wrong_count']),skip=numOf(result['skipped_count']),total=numOf(result['total_questions']);
    return Scaffold(appBar:AppBar(automaticallyImplyLeading:false,title:const Text('Kết quả thi'),actions:[Padding(padding:const EdgeInsets.only(right:12),child:chip(numOf(result['status'])==2?'Hết giờ':'Đã hoàn thành',color:mint,fg:const Color(0xff047857)))]),
      body:ListView(padding:const EdgeInsets.all(16),children:[
        panel(Column(crossAxisAlignment:CrossAxisAlignment.start,children:[label('Đề thi'),heading(str(result['title']),size:22),const SizedBox(height:14),Row(children:[Expanded(child:metric('Sinh viên',str(result['student_name']),bg,ink)),const SizedBox(width:8),Expanded(child:metric('Thời gian đã sử dụng',duration(),bg,ink))])])),
        const SizedBox(height:14),panel(Column(children:[label('Tổng số câu đúng',size:14),const SizedBox(height:16),SizedBox(width:180,height:180,child:Stack(alignment:Alignment.center,children:[CustomPaint(size:const Size(180,180),painter:Ring(correct,wrong,skip)),Column(mainAxisSize:MainAxisSize.min,children:[heading('$correct/$total',size:30),label('câu đúng')])])),const SizedBox(height:18),Row(children:[Expanded(child:metric('Câu đúng','$correct',mint,green)),const SizedBox(width:6),Expanded(child:metric('Câu sai','$wrong',rose,red)),const SizedBox(width:6),Expanded(child:metric('Bỏ qua','$skip',bg,muted))]),const SizedBox(height:12),heading('Điểm: ${result['score']}/10',size:17)])),
        const SizedBox(height:18),FilledButton.icon(onPressed:()=>open(context,ReviewPage(id:numOf(result['attempt_id']))),icon:const Icon(Icons.fact_check_outlined),label:const Text('Xem lại bài làm')),
        const SizedBox(height:8),OutlinedButton.icon(onPressed:()=>Navigator.popUntil(context,(r)=>r.isFirst),icon:const Icon(Icons.home_outlined),label:const Text('Quay về trang chủ')),
      ]));
  }
}
class Ring extends CustomPainter{
  final int correct,wrong,skip;Ring(this.correct,this.wrong,this.skip);
  @override void paint(Canvas canvas,Size size){
    final total=correct+wrong+skip;
    final rect=Offset.zero&size;
    final p=Paint()..style=PaintingStyle.stroke..strokeWidth=18;
    final r=rect.deflate(12);
    double start=-math.pi/2;
    if(total==0){canvas.drawArc(r,0,2*math.pi,false,p..color=line);return;}
    for(final item in [(correct,green),(wrong,red),(skip,const Color(0xffcbd5e1))]){
      final sweep=item.$1/total*2*math.pi;if(sweep>0)canvas.drawArc(r,start,sweep,false,p..color=item.$2);start+=sweep;
    }
  }
  @override bool shouldRepaint(covariant Ring old)=>correct!=old.correct||wrong!=old.wrong||skip!=old.skip;
}
class ReviewPage extends StatefulWidget{
  final int id;const ReviewPage({super.key,required this.id});
  @override State<ReviewPage> createState()=>_ReviewState();
}
class _ReviewState extends State<ReviewPage>{
  List<Json> qs=[],passages=[];bool loading=true;Object? error;String filter='all';
  @override void initState(){super.initState();load();}
  Future<void> load()async{
    setState((){loading=true;error=null;});
    try{final r=await Api.get('/attempts/${widget.id}/review');if(mounted)setState((){qs=rows(r['questions']);passages=rows(r['passages']);});}
    catch(e){if(mounted)setState(()=>error=e);}
    finally{if(mounted)setState(()=>loading=false);}
  }
  bool correct(Json q)=>q['SelectedAnswerId']!=null&&q['SelectedAnswerId']==q['CorrectAnswerId'];
  String kind(Json q)=>q['SelectedAnswerId']==null?'skip':correct(q)?'right':'wrong';
  @override Widget build(BuildContext context)=>Scaffold(appBar:AppBar(title:const Text('Xem lại bài làm')),body:loading?const Center(child:CircularProgressIndicator()):error!=null?errorView(error!,load):ListView(padding:const EdgeInsets.all(12),children:[
    Wrap(spacing:5,children:[for(final entry in {'all':'Tất cả','right':'Câu đúng','wrong':'Câu sai','skip':'Bỏ qua'}.entries)ChoiceChip(label:Text(entry.value),selected:filter==entry.key,onSelected:(_)=>setState(()=>filter=entry.key))]),
    const SizedBox(height:10),for(final q in qs.where((q)=>filter=='all'||kind(q)==filter))...[
      panel(Column(crossAxisAlignment:CrossAxisAlignment.start,children:[
        Row(children:[Expanded(child:heading('Câu ${displayed(q)} · Part ${q['Part']}',size:15)),chip(kind(q)=='skip'?'Bỏ qua':correct(q)?'Đúng':'Sai',color:kind(q)=='skip'?bg:correct(q)?mint:rose,fg:kind(q)=='skip'?muted:correct(q)?green:red)]),
        if(passages.any((p)=>p['GroupId']==q['GroupId']))ExpansionTile(tilePadding:EdgeInsets.zero,title:label('Xem đoạn văn',color:blue),children:[for(final p in passages.where((p)=>p['GroupId']==q['GroupId']))Padding(padding:const EdgeInsets.only(bottom:10),child:Text(remapReferences(str(p['PassageText']), qs.where((item) => item['GroupId'] == q['GroupId']))))]),
        const SizedBox(height:8),Text(str(q['Content'])),const SizedBox(height:12),
        for(final a in rows(q['Answers']))...[
          optionTile(a,selected:q['SelectedAnswerId']==a['AnswerId'],reviewColor:q['CorrectAnswerId']==a['AnswerId']?green:q['SelectedAnswerId']==a['AnswerId']?red:null,badge:q['CorrectAnswerId']==a['AnswerId']?'Đáp án đúng':q['SelectedAnswerId']==a['AnswerId']?'Bạn chọn':null),const SizedBox(height:6)],
        if(str(q['Hint']).isNotEmpty)panel(Column(crossAxisAlignment:CrossAxisAlignment.start,children:[label('Gợi ý / giải thích',color:blue,weight:FontWeight.w700),Text(str(q['Hint']))]),color:bg),
      ])),const SizedBox(height:12),
    ],
    if(qs.where((q)=>filter=='all'||kind(q)==filter).isEmpty)const Text('Không có câu hỏi trong nhóm này.'),
  ]));
}
