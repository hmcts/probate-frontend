'use strict';

const ValidationStep = require('app/core/steps/ValidationStep');
const FormatName = require('app/utils/FormatName');
const AssetsOutsideAnswerResolver = require('app/utils/AssetsOutsideAnswerResolver');

class AssetsOutside extends ValidationStep {

    static getUrl() {
        return '/assets-outside-england-wales';
    }

    getContextData(req) {
        const ctx = super.getContextData(req);
        const formdata = req.session.form;
        if (req.method === 'GET' && !ctx.assetsOutside) {
            ctx.assetsOutside = AssetsOutsideAnswerResolver.resolve(formdata);
        }
        ctx.deceasedName = FormatName.format(formdata.deceased);
        return ctx;
    }

    nextStepOptions() {
        return {
            options: [
                {key: 'assetsOutside', value: 'optionYes', choice: 'hasAssetsOutside'}
            ]
        };
    }

    action(ctx, formdata) {
        super.action(ctx, formdata);
        delete ctx.deceasedName;

        formdata.assets = formdata.assets || {};
        formdata.assets.assetsoverseas = ctx.assetsOutside;
        formdata.iht = formdata.iht || {};
        formdata.iht.assetsOutside = ctx.assetsOutside;

        if (ctx.assetsOutside === 'optionNo') {
            delete ctx.netValueAssetsOutsideField;
            ctx.netValueAssetsOutside = 0;
        }

        return [ctx, formdata];
    }
}

module.exports = AssetsOutside;
