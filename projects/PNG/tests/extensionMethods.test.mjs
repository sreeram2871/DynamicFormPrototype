import {test} from 'node:test'
import assert from 'node:assert/strict'
import {calculateDiscount,validateForm} from '../src/methods/extensionMethods.ts'
const context = formData => ({contractVersion:1,tenantId:2,projectCode:'PNG',formKey:'dynamic-form',formData,event:{type:'onChange'}})
test('Retail discount',()=>assert.deepEqual(calculateDiscount(context({orderAmount:'10000',customerType:'Retail'})).fieldUpdates,{discountAmount:'1000.00',netAmount:'9000.00'}))
test('Distributor discount',()=>assert.deepEqual(calculateDiscount(context({orderAmount:'10000',customerType:'Distributor'})).fieldUpdates,{discountAmount:'1500.00',netAmount:'8500.00'}))
test('rejects invalid amount and customer type',()=>{assert.equal(calculateDiscount(context({orderAmount:'-1',customerType:'Retail'})).success,false);assert.equal(calculateDiscount(context({orderAmount:'1',customerType:'Unknown'})).success,false)})
test('validation checks existing name',()=>{assert.equal(validateForm(context({name:'AB'})).success,false);assert.equal(validateForm(context({name:'Example'})).success,true)})
