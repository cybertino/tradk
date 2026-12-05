import testModule from '../externalModule.js';
import { addHookTo } from '@tradk/module';

addHookTo(testModule).before('createProduct', (context) => {
  // context.db.insert()
});
