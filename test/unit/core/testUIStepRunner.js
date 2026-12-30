const UIStepRunner = require('app/core/runners/UIStepRunner');
const sinon = require('sinon');
const chai = require('chai');
const expect = chai.expect;
const sinonChai = require('sinon-chai');
const DetectDataChange = require('app/wrappers/DetectDataChange');
chai.use(sinonChai);
const co = require('co');

describe('UIStepRunner', () => {
    const req = {
        session: {
            language: 'en',
            form: {
                declaration: {
                    declarationCheckbox: 'true'
                }
            },
            back: ['hello']
        }
    };
    const reqIsSaveAndClose = {
        session: {
            language: 'en',
            form: {
                declaration: {
                    declarationCheckbox: 'true'
                },
                isSaveAndClose: 'true'
            },
            back: ['hello']
        }
    };
    const req400 = {
        session: {
            language: 'en',
            regId: 'regid123',
            form: {
                caseType: 'gop',
                ccdCase: {
                    id: 1234567890123456,
                    state: 'Pending'
                }
            },
            back: ['hello']
        },
        userLoggedIn: true,
        log: {
            error: sinon.spy()
        }
    };
    it('declarationCheckbox should be false where hasDataChanged is true', (done) => {
        const stepName = 'test';
        const step = {
            name: stepName,
            validate: () => [false, []],
            getUrlWithContext: () => 'hello',
            getContextData: () => '',
            nextStepUrl: () => '',
            action: () => [{}, req.session.form],
            constructor: {
                getUrl: () => 'hello'
            }
        };
        const hasDataChangedStub = sinon.stub(DetectDataChange.prototype, 'hasDataChanged').returns(true);
        const expectedForm = {
            declarationCheckbox: 'false',
            hasDataChanged: 'true'
        };
        const res = {
            redirect: (url) => url
        };

        const runner = new UIStepRunner();
        co(function* () {
            yield runner.handlePost(step, req, res);
            expect(req.session.form.declaration).to.deep.equal(expectedForm);
            expect(req.session.form.eventDescription).equal('Page completed: hello');
            hasDataChangedStub.restore();
            done();
        });

    });
    it('should redirect to /task-list as isSaveAndClose true', (done) => {
        const stepName = 'test';
        const step = {
            name: stepName,
            validate: () => [false, []],
            getUrlWithContext: () => 'hello',
            getContextData: () => ({'isSaveAndClose': 'true'}),
            nextStepUrl: () => '',
            action: () => [{}, req.session.form],
            constructor: {
                getUrl: () => 'hello'
            }
        };
        const resIsSaveAndClose = {
            redirect: sinon.spy()
        };
        const runner = new UIStepRunner();
        co(function* () {
            yield runner.handlePost(step, reqIsSaveAndClose, resIsSaveAndClose);
            sinon.assert.calledOnce(resIsSaveAndClose.redirect);
            expect(resIsSaveAndClose.redirect).to.have.been.calledWith('/task-list');
            done();
        });
    });
    it('should return an error on a 400 Bad Request', (done) => {
        const stepName = 'DeceasedAddress';
        const step = {
            name: stepName,
            template: 'ui/copies/uk/template',
            validate: () => [false, []],
            getUrlWithContext: () => 'hello',
            getContextData: () => '',
            nextStepUrl: () => '',
            action: () => [{}, req400.session.form],
            constructor: {
                getUrl: () => 'hello'
            },
            shouldPersistFormData: () => true,
            persistFormData: () => ({name: 'Error', message: 'xxxxxxx'}),
            generateContent: () => '',
            generateFields: () => '',
            commonContent: () => ''
        };

        const res400 = {
            redirect: (url) => url,
        };

        res400.render = sinon.spy();
        res400.status = sinon.spy();
        res400.statusCode=400;
        res400.body = 'wrong header';

        const runner = new UIStepRunner();
        co(function* () {
            yield runner.handlePost(step, req400, res400);
            expect(res400.statusCode).to.equal(400);
            expect(res400).to.have.property('body');
            expect(res400.body).to.equal('wrong header');
            done();
        });
    });
    it('should return 204 and not redirect when uploading a document', (done) => {
        const reqIsUploadingDocument = {
            session: {
                language: 'en',
                form: {
                    declaration: {
                        declarationCheckbox: 'true'
                    }
                },
                back: ['hello']
            },
            body: {
                isUploadingDocument: 'true'
            }
        };

        const step = {
            name: 'test',
            validate: () => [false, []],
            getContextData: () => ({
                isUploadingDocument: 'true'
            }),
            getUrlWithContext: () => '/provide-information',
            nextStepUrl: () => '/task-list',
            action: () => [{}, reqIsUploadingDocument.session.form],
            constructor: {
                getUrl: () => 'hello'
            }
        };

        const res = {
            sendStatus: sinon.spy(),
            redirect: sinon.spy()
        };

        const runner = new UIStepRunner();

        co(function* () {
            yield runner.handlePost(step, reqIsUploadingDocument, res);

            sinon.assert.calledOnceWithExactly(res.sendStatus, 204);
            sinon.assert.notCalled(res.redirect);

            done();
        });
    });

    it('should mark declaration changed after confirmed executor removal', (done) => {
        const reqRemovalYes = {
            session: {
                language: 'en',
                haveAllExecutorsDeclared: 'false',
                form: {
                    declaration: {
                        declarationCheckbox: 'true'
                    },
                    executors: {
                        executorsNumber: 3,
                        otherExecutorsApplying: true,
                        list: [
                            {fullName: 'Applicant', isApplicant: true, isApplying: true},
                            {fullName: 'Executor One', isApplying: true},
                            {fullName: 'Executor Two', isApplying: false}
                        ]
                    }
                },
                back: ['hello']
            },
            body: {
                removeExecutor: 'optionYes'
            },
            params: ['2'],
            get: sinon.stub().returns('localhost'),
            log: {
                error: sinon.spy(),
                info: sinon.spy()
            }
        };
        const step = {
            name: 'RemoveExecutor',
            section: 'executors',
            schemaFile: {$id: 'remove-executor'},
            validate: () => [true, []],
            getUrlWithContext: () => '/executor-names/remove/2',
            getContextData: () => ({
                removeExecutor: 'optionYes',
                index: 2,
                executorsNumber: 2,
                list: [
                    {fullName: 'Applicant', isApplicant: true, isApplying: true},
                    {fullName: 'Executor One', isApplying: true},
                    {fullName: 'Executor Two', isApplying: false}
                ]
            }),
            handlePost: (ctx) => {
                ctx.list.splice(ctx.index, 1);
                ctx.executorsNumber = ctx.list.length;
                return [ctx, []];
            },
            nextStepUrl: () => '/executors-named',
            action: ctx => [ctx, reqRemovalYes.session.form],
            shouldPersistFormData: () => false,
            generateFields: () => ({}),
            constructor: {
                getUrl: () => '/executor-names/remove/2'
            }
        };
        const res = {
            redirect: sinon.spy(),
            status: sinon.stub().returnsThis(),
            render: sinon.spy()
        };

        const runner = new UIStepRunner();
        co(function* () {
            yield runner.handlePost(step, reqRemovalYes, res);
            expect(reqRemovalYes.session.form.declaration.declarationCheckbox).to.equal('false');
            expect(reqRemovalYes.session.form.declaration.hasDataChanged).to.equal('true');
            expect(reqRemovalYes.session.form.executors.executorsNumber).to.equal(2);
            expect(reqRemovalYes.session.form.executors.list).to.deep.equal([
                {fullName: 'Applicant', isApplicant: true, isApplying: true},
                {fullName: 'Executor One', isApplying: true}
            ]);
            expect(res.redirect).to.have.been.calledWith('/executors-named');
            done();
        });
    });

    it('should not mark declaration changed when executor removal is not confirmed', (done) => {
        const reqRemovalNo = {
            session: {
                language: 'en',
                haveAllExecutorsDeclared: 'false',
                form: {
                    declaration: {
                        declarationCheckbox: 'true'
                    },
                    executors: {
                        executorsNumber: 3,
                        otherExecutorsApplying: true,
                        list: [
                            {fullName: 'Applicant', isApplicant: true, isApplying: true},
                            {fullName: 'Executor One', isApplying: true},
                            {fullName: 'Executor Two', isApplying: false}
                        ]
                    }
                },
                back: ['hello']
            },
            body: {
                removeExecutor: 'optionNo'
            },
            params: ['2'],
            get: sinon.stub().returns('localhost'),
            log: {
                error: sinon.spy(),
                info: sinon.spy()
            }
        };
        const step = {
            name: 'RemoveExecutor',
            section: 'executors',
            schemaFile: {$id: 'remove-executor'},
            validate: () => [true, []],
            getUrlWithContext: () => '/executor-names/remove/2',
            getContextData: () => ({
                removeExecutor: 'optionNo',
                index: 2,
                executorsNumber: 3,
                list: [
                    {fullName: 'Applicant', isApplicant: true, isApplying: true},
                    {fullName: 'Executor One', isApplying: true},
                    {fullName: 'Executor Two', isApplying: false}
                ]
            }),
            handlePost: (ctx) => [ctx, []],
            nextStepUrl: () => '/executors-named',
            action: ctx => [ctx, reqRemovalNo.session.form],
            shouldPersistFormData: () => false,
            generateFields: () => ({}),
            constructor: {
                getUrl: () => '/executor-names/remove/2'
            }
        };
        const res = {
            redirect: sinon.spy(),
            status: sinon.stub().returnsThis(),
            render: sinon.spy()
        };

        const runner = new UIStepRunner();
        co(function* () {
            yield runner.handlePost(step, reqRemovalNo, res);
            expect(reqRemovalNo.session.form.declaration.declarationCheckbox).to.equal('true');
            expect(reqRemovalNo.session.form.declaration.hasDataChanged).to.equal(undefined);
            expect(reqRemovalNo.session.form.executors.executorsNumber).to.equal(3);
            expect(reqRemovalNo.session.form.executors.list).to.deep.equal([
                {fullName: 'Applicant', isApplicant: true, isApplying: true},
                {fullName: 'Executor One', isApplying: true},
                {fullName: 'Executor Two', isApplying: false}
            ]);
            expect(res.redirect.firstCall.args[0]).to.equal('/executors-named');
            done();
        });
    });
});
