'use strict';

const ValidationStep = require('app/core/steps/ValidationStep');
const featureToggle = require('app/utils/FeatureToggle');
const config = require('config');
const AssetsOutsideAnswerResolver = require('app/utils/AssetsOutsideAnswerResolver');

class CopiesUk extends ValidationStep {

    static getUrl() {
        return '/copies-uk';
    }

    getContextData(req) {
        const ctx = super.getContextData(req);
        ctx.uk = ctx.uk ? parseInt(ctx.uk): ctx.uk;
        const assetsOutsideAnswer = AssetsOutsideAnswerResolver.resolve(req.session.form);
        ctx.hasAssetsOutside = assetsOutsideAnswer === 'optionYes';
        ctx.missingAssetsOutside = assetsOutsideAnswer === null;
        return ctx;
    }

    handleGet(ctx, formdata, featureToggles) {
        const isFtFeesIncrease2026 = featureToggle.isEnabled(featureToggles, 'ft_probate_fee_increase_2026');
        ctx.copiesUKFee = isFtFeesIncrease2026 ? config.fee.copiesUKFee2026 : config.fee.copiesUKFee;
        return [ctx];
    }

    handlePost(ctx, errors) {
        ctx.uk = ctx.uk || 0;
        return [ctx, errors];
    }

    nextStepOptions() {
        return {
            options: [
                {key: 'missingAssetsOutside', value: true, choice: 'missingAssetsOutside'},
                {key: 'hasAssetsOutside', value: true, choice: 'hasAssetsOutside'}
            ]
        };
    }

    isComplete(ctx) {
        return [ctx.uk >= 0, 'inProgress'];
    }

    action(ctx, formdata) {
        super.action(ctx, formdata);

        if (typeof ctx.missingAssetsOutside === 'boolean') {
            formdata.copies = formdata.copies || {};
            formdata.copies.askedAssetsOverseasInCopies = ctx.missingAssetsOutside;
        }
        if (ctx.hasAssetsOutside === false && formdata.copies) {
            formdata.copies.overseas = 0;
        }
        delete ctx.hasAssetsOutside;
        delete ctx.missingAssetsOutside;
        if (formdata.applicant) {
            delete formdata.applicant.addresses;
        }
        if (formdata.deceased) {
            delete formdata.deceased.addresses;
        }
        if (formdata.executors?.list?.length > 0) {
            formdata.executors.list.forEach((executor) => {
                delete executor.addresses;
            });
        }
        return [ctx, formdata];
    }
}

module.exports = CopiesUk;
