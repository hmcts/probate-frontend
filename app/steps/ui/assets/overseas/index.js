'use strict';

const ValidationStep = require('app/core/steps/ValidationStep');
const FormatName = require('app/utils/FormatName');
const AssetsOutsideAnswerResolver = require('app/utils/AssetsOutsideAnswerResolver');

class AssetsOverseas extends ValidationStep {

    static getUrl() {
        return '/assets-overseas';
    }

    getContextData(req) {
        const ctx = super.getContextData(req);
        const formdata = req.session.form;
        if (req.method === 'GET') {
            delete ctx.assetsoverseas;
        }
        if (req.method === 'GET' && !ctx.assetsoverseas) {
            ctx.assetsoverseas = AssetsOutsideAnswerResolver.resolve(formdata);
        }
        ctx.deceasedName = FormatName.format(formdata.deceased);
        return ctx;
    }

    nextStepOptions() {
        return {
            options: [
                {key: 'assetsoverseas', value: 'optionYes', choice: 'assetsoverseas'}
            ]
        };
    }

    action(ctx, formdata) {
        super.action(ctx, formdata);

        formdata.assets = formdata.assets || {};
        formdata.assets.assetsoverseas = ctx.assetsoverseas;
        formdata.iht = formdata.iht || {};
        formdata.iht.assetsOutside = ctx.assetsoverseas;

        if (ctx.assetsoverseas !== 'optionYes' && formdata.copies) {
            formdata.copies.overseas = 0;
        }

        delete ctx.deceasedName;
        return [ctx, formdata];
    }
}

module.exports = AssetsOverseas;
