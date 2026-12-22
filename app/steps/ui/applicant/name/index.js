'use strict';

const ValidationStep = require('app/core/steps/ValidationStep');
const ContainsUrl = require('app/utils/ContainsUrl');
const FieldError = require("../../../../components/error");
const FormatName = require('../../../../utils/FormatName');


class ApplicantName extends ValidationStep {

    static getUrl() {
        return '/applicant-name';
    }
    getContextData(req) {
        const ctx = super.getContextData(req);
        const formdata = req.session.form;
        ctx.deceasedName = FormatName.format(formdata.deceased);
        return ctx;
    }

    action(ctx, formdata) {
        super.action(ctx, formdata);
        delete ctx.deceasedName;
        return [ctx, formdata];
    }

    handlePost(ctx, errors, formdata, session) {
        const content = this.generateContent({}, {}, session.language);
        const addError = (field, type) =>
            errors.push(FieldError(field, type, this.resourcePath, content, session.language));

        ['firstName', 'lastName'].forEach((field) => {
            const value = ctx[field];
            if (!value) {
                return;
            }

            if (value.length < 2) {
                addError(field, 'minLength');
            } else if (value.length > 100) {
                addError(field, 'maxLength');
            }

            if (ContainsUrl(value)) {
                addError(field, 'invalid');
            }
        });

        return [ctx, errors];
    }

}

module.exports = ApplicantName;
