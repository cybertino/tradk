import testModule from '../testModule.js';
import { addHookTo } from '../tools/module.js';

addHookTo(testModule).before('test', (context) => {
  // context.db.insert()
});
