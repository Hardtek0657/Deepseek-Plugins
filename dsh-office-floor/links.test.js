import test from 'node:test'
import assert from 'node:assert/strict'
import {noteLinks} from './links.js'

test('links match unique titles and never expand ambiguous or missing notes',()=>{
  const a={id:'a',title:'Plan',text:'[[plan]] [[ Build ]] [[BUILD]] [[Test]] [[Missing]]'}
  const b={id:'b',title:'Build',text:'[[Ｐｌａｎ]]'}
  const notes=[a,b,{id:'c',title:'Test',text:''},{id:'d',title:'test',text:''}]
  assert.deepEqual(noteLinks(notes,a),{incoming:[b],outgoing:[b],unresolved:['test','missing']})
  assert.deepEqual(noteLinks(notes,{title:'New',text:'[[Plan]]'}),{incoming:[],outgoing:[a],unresolved:[]})
})
