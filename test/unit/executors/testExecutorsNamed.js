'use strict';
const initSteps = require('app/core/initSteps');
const {expect, assert} = require('chai');
const content = require('../../../app/resources/en/translation/executors/named.json');
const steps = initSteps([`${__dirname}/../../../app/steps/action/`, `${__dirname}/../../../app/steps/ui`]);
const ExecutorsNamed = steps.ExecutorsNamed;

describe('ExecutorsNamed', () => {

    describe('getUrl()', () => {
        it('should return the correct url', (done) => {
            const url = ExecutorsNamed.constructor.getUrl();
            expect(url).to.equal('/executors-named');
            done();
        });
    });

    describe('nextStepOptions()', () => {
        it('should return the correct options', (done) => {
            const ctx = {};
            const nextStepOptions = ExecutorsNamed.nextStepOptions(ctx);
            expect(nextStepOptions).to.deep.equal({
                options: [
                    {key: 'multiExec', value: true, choice: 'multiExec'},
                    {key: 'multiExecOptionNo', value: true, choice: 'multiExecOptionNo'},
                    {key: 'singleExec', value: true, choice: 'otherwise'}
                ]
            });
            done();
        });
    });

    describe('createExecutorList()', () => {
        it('should create a list with the main applicant as the first executor', () => {
            const ctx = {};
            const formdata = {
                applicant: {
                    'firstName': 'Dave',
                    'lastName': 'Bassett',
                    'nameAsOnTheWill': 'optionYes',
                    'alias': 'David James',
                    'aliasReason': 'Divorce',
                    'otherReason': ''
                },
                executors: []
            };
            ExecutorsNamed.createExecutorList(ctx, formdata);
            assert.lengthOf(ctx.list, 1);
            expect(ctx.list[0]).to.deep.equal({
                firstName: 'Dave',
                lastName: 'Bassett',
                nameAsOnTheWill: 'optionYes',
                alias: 'David James',
                aliasReason: 'Divorce',
                otherReason: '',
                isApplying: true,
                isApplicant: true,
                fullName: 'Dave Bassett'
            });
        });

        it('should handle an empty executors list', () => {
            const ctx = {};
            const formdata = {
                applicant: {
                    'firstName': 'Dave',
                    'lastName': 'Bassett',
                    'nameAsOnTheWill': 'optionYes',
                    'alias': 'David James',
                    'aliasReason': 'Divorce',
                    'otherReason': ''
                },
                executors: []
            };
            ExecutorsNamed.createExecutorList(ctx, formdata);
            assert.lengthOf(ctx.list, 1);
        });

        it('should handle multiple executors', () => {
            const ctx = {};
            const formdata = {
                applicant: {
                    'firstName': 'Dave',
                    'lastName': 'Bassett',
                    'nameAsOnTheWill': 'optionYes',
                    'alias': 'David James',
                    'aliasReason': 'Divorce',
                    'otherReason': ''
                },
                executors: {
                    list: [
                        {
                            'firstName': 'Dave',
                            'lastName': 'Bassett',
                            'isApplying': 'optionYes',
                            'isApplicant': true
                        }, {
                            fullName: 'Ed Brown'
                        }, {
                            fullName: 'Dave Miller'
                        }
                    ]
                }
            };
            ExecutorsNamed.createExecutorList(ctx, formdata);
            assert.lengthOf(ctx.list, 3);
            expect(ctx.list[1]).to.deep.equal({
                fullName: 'Ed Brown'
            });
            expect(ctx.list[2]).to.deep.equal({
                fullName: 'Dave Miller'
            });
        });
    });
    describe('isComplete', () => {
        it('should return inProgresswhen executorsNamed is Yes', () => {
            const ctx = {executorsNamed: 'optionYes'};
            const result = ExecutorsNamed.isComplete(ctx);
            expect(result).to.deep.equal([true, 'inProgress']);
        });

        it('should return inProgress when executorsNamed is No', () => {
            const ctx = {executorsNamed: 'optionNo'};
            const result = ExecutorsNamed.isComplete(ctx);
            expect(result).to.deep.equal([true, 'inProgress']);
        });

        it('should not return inProgress when executorsNamed is undefined', () => {
            const ctx = {};
            const result = ExecutorsNamed.isComplete(ctx);
            expect(result).to.deep.equal([false, 'inProgress']);
        });
    });
    describe('ExecutorsNamed handlePost', () => {
        let ctx;
        let errors;
        let formdata;
        let session;

        beforeEach(() => {
            ctx = {
                executorsNamed: '',
                list: [],
                codicilPresent: false
            };
            errors = [];
            formdata = {};
            session = {language: 'en'};
        });

        it('should add invalid error if list length is less than 1', () => {
            ctx.executorsNamed = 'optionYes';
            [ctx, errors] = ExecutorsNamed.handlePost(ctx, errors, formdata, session);
            expect(errors).to.deep.equal([
                {
                    field: 'executorsNamed',
                    href: '#executorsNamed',
                    msg: content.errors.executorsNamed.invalidExecutorCount
                }
            ]);
        });

        it('should add invalid error if list length is greater than 20', () => {
            ctx.executorsNamed = 'optionYes';
            ctx.list = new Array(21).fill({});
            [ctx, errors] = ExecutorsNamed.handlePost(ctx, errors, formdata, session);
            expect(errors).to.deep.equal([
                {
                    field: 'executorsNamed',
                    href: '#executorsNamed',
                    msg: content.errors.executorsNamed.invalidExecutorCount
                }
            ]);
        });

        it('should add invalid error if list length is greater than 20 and executorsNamed is optionNo', () => {
            ctx.executorsNamed = 'optionNo';
            ctx.list = new Array(21).fill({});
            [ctx, errors] = ExecutorsNamed.handlePost(ctx, errors, formdata, session);
            expect(errors).to.deep.equal([
                {
                    field: 'executorsNamed',
                    href: '#executorsNamed',
                    msg: content.errors.executorsNamed.invalidExecutorCount
                }
            ]);
        });

        it('should set executorName if executorsNamed is optionYes', () => {
            ctx.executorsNamed = 'optionYes';
            ctx.list = [{fullName: 'Executor 1'}, {fullName: 'Executor 2'}];
            [ctx, errors] = ExecutorsNamed.handlePost(ctx, errors, formdata, session);
            expect(errors).to.deep.equal([]);
            expect(ctx.executorName).to.deep.equal(['Executor 1', 'Executor 2']);
        });

        it('should set executorsNumber to the length of the list', () => {
            ctx.executorsNamed = 'optionYes';
            ctx.list = [{fullName: 'Executor 1'}, {fullName: 'Executor 2'}];
            [ctx, errors] = ExecutorsNamed.handlePost(ctx, errors, formdata, session);
            expect(ctx.executorsNumber).to.equal(2);
        });

        it('should block stale submissions when remove-executor recovery is required', () => {
            ctx.removeExecutorRecoveryRequired = true;
            ctx.executorsNamed = 'optionYes';
            ctx.list = [{fullName: 'Executor 1'}, {fullName: 'Executor 2'}];
            [ctx, errors] = ExecutorsNamed.handlePost(ctx, errors, formdata, session);
            expect(errors).to.have.lengthOf(1);
            expect(errors[0].field).to.equal('formSubmissionUnsuccessful');
            expect(errors[0].href).to.equal('#formSubmissionUnsuccessful');
            expect(errors[0].msg).to.include('could not be saved');
        });
    });

    describe('ExecutorsNamed validate', () => {
        it('should return required error if executorsNamed is blank and codicilPresent is false', () => {
            const ctx = {
                executorsNamed: '',
                codicilPresent: false
            };
            const [isValid, errors] = ExecutorsNamed.validate(ctx, {}, 'en');
            expect(isValid).to.equal(false);
            expect(errors).to.deep.equal([
                {
                    field: 'executorsNamed',
                    href: '#executorsNamed',
                    msg: content.errors.executorsNamed.required
                }
            ]);
        });

        it('should return requiredCodicils error if executorsNamed is blank and codicilPresent is true', () => {
            const ctx = {
                executorsNamed: '',
                codicilPresent: true
            };
            const [isValid, errors] = ExecutorsNamed.validate(ctx, {}, 'en');
            expect(isValid).to.equal(false);
            expect(errors).to.deep.equal([
                {
                    field: 'executorsNamed',
                    href: '#executorsNamed',
                    msg: content.errors.executorsNamed.requiredCodicils
                }
            ]);
        });

        it('should return invalid error if executorsNamed has an invalid non-empty value', () => {
            const ctx = {
                executorsNamed: 'invalidValue',
                codicilPresent: true
            };
            const [isValid, errors] = ExecutorsNamed.validate(ctx, {}, 'en');
            expect(isValid).to.equal(false);
            expect(errors).to.deep.equal([
                {
                    field: 'executorsNamed',
                    href: '#executorsNamed',
                    msg: content.errors.executorsNamed.invalid
                }
            ]);
        });
    });
});
