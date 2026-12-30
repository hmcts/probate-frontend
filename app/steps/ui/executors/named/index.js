'use strict';

const {randomUUID} = require('crypto');
const ValidationStep = require('app/core/steps/ValidationStep');
const ExecutorsWrapper = require('app/wrappers/Executors');
const {get} = require('lodash');
const FormatName = require('../../../../utils/FormatName');
const WillWrapper = require('../../../../wrappers/Will');
const FieldError = require('../../../../components/error');

class ExecutorsNamed extends ValidationStep {

    static getUrl() {
        return '/executors-named';
    }

    getContextData(req) {
        let ctx = super.getContextData(req);
        ctx = this.createExecutorList(ctx, req.session.form);
        this.setCodicilFlagInCtx(ctx, req.session.form);
        const caseId = req.session.form?.ccdCase?.id;
        const removeExecutorListRef = randomUUID();
        req.session.removeExecutorListContext = {caseId, removeExecutorListRef};
        ctx.removeExecutorListRef = removeExecutorListRef;
        const isExecutorsNamedSubmission = req.method === 'POST' && req.path === ExecutorsNamed.getUrl();
        const executorsNamedSubmitted = Object.prototype.hasOwnProperty.call(req.body || {}, 'executorsNamed');
        if (isExecutorsNamedSubmission && !executorsNamedSubmitted) {
            delete ctx.executorsNamed;
        }
        return ctx;
    }

    setCodicilFlagInCtx(ctx, formdata) {
        ctx.codicilPresent = (new WillWrapper(formdata.will)).hasCodicils();
    }

    handleGet(ctx) {
        ctx.executorsNamed = '';
        return [ctx];
    }

    validate(ctx, formdata, language) {
        const [isValid, errors] = super.validate(ctx, formdata, language);
        if (!isValid && ctx.codicilPresent && typeof ctx.executorsNamed === 'undefined') {
            const requiredCodicilsError = FieldError('executorsNamed', 'requiredCodicils', this.resourcePath,
                this.generateContent({}, {}, language), language);
            errors.forEach(error => {
                if (error.field === 'executorsNamed') {
                    error.msg = requiredCodicilsError.msg;
                }
            });
        }
        return [isValid, errors];
    }

    createExecutorList(ctx, formdata) {
        const executorsWrapper = new ExecutorsWrapper(formdata.executors);
        ctx.list = executorsWrapper.executors();
        ctx.list[0] = {
            firstName: get(formdata, 'applicant.firstName'),
            lastName: get(formdata, 'applicant.lastName'),
            nameAsOnTheWill: get(formdata, 'applicant.nameAsOnTheWill'),
            alias: get(formdata, 'applicant.alias'),
            aliasReason: get(formdata, 'applicant.aliasReason'),
            otherReason: get(formdata, 'applicant.otherReason'),
            isApplying: true,
            isApplicant: true,
            fullName: `${get(formdata, 'applicant.firstName')} ${get(formdata, 'applicant.lastName')}`
        };

        ctx.list = [...executorsWrapper.executors().map(executor => ({
            ...executor,
            fullName: executor.fullName
        }))];
        ctx.executorsNumber = ctx.list.length;
        const applicant = formdata.applicant;
        ctx.applicantName= applicant?.alias ?? FormatName.format(applicant);

        if (ctx.list.length > ctx.executorsNumber) {
            return {
                executorsRemoved: executorsWrapper.executorsInvited(),
                list: executorsWrapper.mainApplicant(),
                executorsNumber: ctx.executorsNumber
            };
        }
        return ctx;
    }

    handlePost(ctx, errors, formdata, session) {
        const isSaveAndClose = typeof get(ctx, 'isSaveAndClose') !== 'undefined' && get(ctx, 'isSaveAndClose') === 'true';
        if (!isSaveAndClose) {
            if (ctx.list.length < 1 || ctx.list.length > 20) {
                errors.push(FieldError('executorsNamed', 'invalidExecutorCount', this.resourcePath,
                    this.generateContent({}, {}, session.language), session.language));
            }
        }
        if (ctx.executorsNamed === 'optionYes') {
            ctx.executorName = ctx.list.map(executor => executor.fullName) || [];
        }

        ctx.executorsNumber = ctx.list.length;

        return [ctx, errors];
    }

    isComplete(ctx) {
        return [ctx.executorsNamed === 'optionYes' || ctx.executorsNamed === 'optionNo', 'inProgress'];
    }

    action(ctx, formdata) {
        super.action(ctx, formdata);
        delete ctx.removeExecutorListRef;
        return [ctx, formdata];
    }

    nextStepOptions(ctx) {
        ctx.multiExec = ctx.executorsNamed === 'optionYes';
        ctx.multiExecOptionNo = ctx.list && ctx.list.length > 1 && ctx.executorsNamed === 'optionNo';
        ctx.singleExec = ctx.list && ctx.list.length === 1 && ctx.executorsNamed === 'optionNo';
        return {
            options: [
                {key: 'multiExec', value: true, choice: 'multiExec'},
                {key: 'multiExecOptionNo', value: true, choice: 'multiExecOptionNo'},
                {key: 'singleExec', value: true, choice: 'otherwise'}
            ]
        };
    }
}

module.exports = ExecutorsNamed;
