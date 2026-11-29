import testModule from '../externalModule.js';
import { addHookTo } from '../tools/module.js';

addHookTo(testModule).before('createProduct', (context) => {
  // context.db.insert()
});
