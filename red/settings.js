module.exports={
  functionGlobalContext:{diary:require('./diary.js')},
  flowFile:'/project/flows.json', httpAdminRoot:'/editor',
  httpStatic:'/project/public', httpStaticRoot:'/panel/',
  editorTheme:{projects:{enabled:false},tours:false},
  contextStorage:{default:{module:'memory'},disk:{module:'localfilesystem'}},
  uiPort:1880
}
