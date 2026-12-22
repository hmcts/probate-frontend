'use strict';

const ValidationStep = require('app/core/steps/ValidationStep');
const ContainsUrl = require('app/utils/ContainsUrl');
const FormatName = require('app/utils/FormatName');
const WillWrapper = require('../../../../wrappers/Will');
const FieldError = require("../../../../components/error");

class ExecutorsNames extends ValidationStep {

    static getUrl() {
        return '/executors-names';
    }

    getContextData(req) {
        const ctx = super.getContextData(req);
        const formdata = req.session.form;
        const applicant = formdata.applicant;
        this.setCodicilFlagInCtx(ctx, req.session.form);
        ctx.applicantCurrentName = FormatName.applicantWillName(applicant);
        return ctx;
    }

    setCodicilFlagInCtx(ctx, formdata) {
        ctx.codicilPresent = (new WillWrapper(formdata.will)).hasCodicils();
    }

    handleGet(ctx) {
        this.createExecutorFullNameArray(ctx);
        return [ctx];
    }

    createExecutorFullNameArray(ctx) {
        ctx.executorName = [];
    }

    handlePost(ctx, errors, formdata, session) {
        if (!ctx.list) {
            ctx.list = [];
        }
        if (ctx.executorName && ContainsUrl(ctx.executorName)) {
            errors.push(FieldError('executorName', 'invalid', this.resourcePath, this.generateContent({}, {}, session.language), session.language));
            return [ctx, errors];
        }
        if (ctx.executorName && ctx.executorName.length > 0) {
            ctx.list.push({fullName: ctx.executorName});
        }
        return [ctx, errors];
    }

    action(ctx, formdata) {
        super.action(ctx, formdata);
        delete ctx.applicantCurrentName;
        delete ctx.executorName;
        return [ctx, formdata];
    }
}

module.exports = ExecutorsNames;
