import {expect,it} from 'vitest';
import {cloneDocument, ensureUniversalDocument, findElement, unavailableWidgets} from '../../../packages/admin-core/src/lib/builder-document';

it('keeps extension fields, child identities and responsive data when editing a cloned document',()=>{
    const raw = {
        format:'bhekor-builder-document',format_version:'1.0.0',id:'page-1',type:'page',title:'Test',
        meta:{extension:{variant:'wide'}},
        root:{id:'root',type:'container',children:[{id:'child',type:'heading',settings:{text:'Before'},responsive:{mobile:{settings:{text:'Mobile'}}}}]},
    };
    const edited=cloneDocument(ensureUniversalDocument(raw));
    const child=findElement(edited.root,'child')!;
    child.settings={text:'After'};
    expect(raw.root.children[0].settings.text).toBe('Before');
    const saved=JSON.parse(JSON.stringify(edited));
    expect(saved.root.children[0]).toEqual({...raw.root.children[0],settings:{text:'After'}});
    expect(saved.meta).toEqual(raw.meta);
});

it('reports missing nested widgets once and retains opaque settings across a sibling edit', () => {
    const widget = {id: 'extra', type: 'vendor.chart', settings: {series: [2, 4]}, vendor: {version: 3}};
    const doc = ensureUniversalDocument({root: {id: 'root', type: 'core.container', children: [
        widget, {...widget, id: 'copy'}, {id: 'text', type: 'core.heading'}
    ]}});
    const edited = cloneDocument(doc);
    const definitions = [{type: 'core.container'}, {type: 'core.heading'}];
    expect(unavailableWidgets(edited.root, definitions)).toEqual(['vendor.chart']);
    findElement(edited.root, 'text')!.settings = {text: 'Updated'};
    expect(JSON.parse(JSON.stringify(edited)).root.children[0]).toEqual(widget);
    expect(unavailableWidgets(edited.root, [...definitions, {type: 'vendor.chart'}])).toEqual([]);
});
