'use strict';
const Service = require('webos-service');
const catalog = require('./catalog');
const service = new Service('com.local.danbotv.catalog');

for (const [name, handler] of Object.entries(catalog)) {
    service.register(name, message => {
        Promise.resolve().then(() => handler(message.payload || {})).then(
            data => message.respond({returnValue:true, data}),
            error => message.respond({returnValue:false, errorCode:1, errorText:error.message || '片源暂时不可用。'})
        );
    });
}
