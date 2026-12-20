// Session 持有连接，WorldLedger 和来客资料共用它。每次调用都释放 wasm 语句，
// 允许同一个 prepare 的返回值在循环里重用，也避免未结束的游标挡住 COMMIT。
export class DatabaseSync {
  constructor(db) {
    this.connection=db;
    this.exec('PRAGMA foreign_keys = ON');
  }
  exec(sql) {this.connection.run(sql);}
  close() {this.connection.close();}
  prepare(sql) {
    const db=this.connection;
    function query(params,all) {
      const stmt=db.prepare(sql);
      try {
        stmt.bind(params);
        if (!all) return stmt.step()?stmt.getAsObject():undefined;
        const rows=[];
        while (stmt.step()) rows.push(stmt.getAsObject());
        return rows;
      } finally {stmt.free();}
    }
    return {
      all:(...params)=>query(params,true),
      get:(...params)=>query(params,false),
      run(...params) {
        db.run(sql,params);
        return {changes:db.getRowsModified()};
      },
    };
  }
}
