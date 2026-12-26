import * as cdk from "aws-cdk-lib";
import { Duration, Size } from "aws-cdk-lib";
import { Template } from "aws-cdk-lib/assertions";
import { AuthorizationType, MockIntegration, RestApi } from "aws-cdk-lib/aws-apigateway";
import { IFunction } from "aws-cdk-lib/aws-lambda";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import {
  BaseConstructs,
  capitalizeFirstLetter,
  createCustomFunction,
  deriveAffix,
  deriveOutput,
  deriveParameter,
  deriveParameterAffix,
  deriveParameterPrefix,
  deriveResourceAffix,
  deriveResourceName,
  lambdaSpec2Function,
  read_cidrs,
  removeLeadingSlash,
  removeNonTextChars,
  spec2Authorizer,
  toOutputKey,
  toParameter,
  toResourceName,
  toSecretKey,
} from "../../../src";

describe("commons utils", () => {
  const props = {
    organisation: "corp",
    department: "main",
    solution: "abc",
    env: { name: "dev", region: "eu-north-1", account: "123456" },
  };

  test("methods work as expected", () => {
    expect( removeNonTextChars("a-b/c.d") ).toEqual( 'abcd' );
    expect( capitalizeFirstLetter("a-b/c.d") ).toEqual( 'A-b/c.d' );
    expect( capitalizeFirstLetter("-b/c.d") ).toEqual( '-b/c.d' );
    expect( deriveParameterPrefix(props) ).toEqual( '/abc/dev' );
    expect( deriveParameter(props, "a-v") ).toEqual( '/abc/dev/av' );
    expect( deriveParameterAffix(props) ).toEqual( '/abc/eunorth1' );
    expect( deriveOutput(props, "a-v") ).toEqual( 'abc-dev-av' );
    expect( deriveAffix(props) ).toEqual( 'AbcDevEunorth1' );
    expect( deriveResourceAffix(props)).toEqual( 'abc-eunorth1' );
    expect( deriveResourceName(props, "av") ).toEqual( 'abc-eunorth1-av' );
    expect( deriveResourceName(props, "av", "xyz") ).toEqual( 'abc-eunorth1-av-xyz' );
    expect( toParameter(props, "a-b", "c-d") ).toEqual( '/abc/ab/cd' );
    expect( toSecretKey(props, "my-secret") ).toEqual( '/abc/mysecret' );
    expect( toOutputKey(props, "my-output") ).toEqual( 'AbcMyoutput' );
    expect( toResourceName(props, "My-Res") ).toEqual( 'abc-eunorth1-myres' );
    expect( removeLeadingSlash("/xyz") ).toEqual( 'xyz' );
    expect( removeLeadingSlash("xyz") ).toEqual( 'xyz' );
  });

  test("read_cidrs reads Cidr entries from json file", () => {
    const tmpFile = path.join(os.tmpdir(), `cidrs-${Date.now()}.json`);
    fs.writeFileSync(tmpFile, JSON.stringify([{ Cidr: "10.0.0.0/8" }, { Cidr: "192.168.0.0/16" }]));
    try {
      expect(read_cidrs(tmpFile)).toEqual(["10.0.0.0/8", "192.168.0.0/16"]);
    } finally {
      fs.unlinkSync(tmpFile);
    }
  });

  test("lambdaSpec2Function with buildArgs and spec2Authorizer branches", () => {
    const app = new cdk.App();
    const stack = new cdk.Stack(app, "UtilsStack", props);
    const base = new BaseConstructs(stack, "Base", {
      ...props,
      keyAlias: "alias/CommonKey",
      withVpc: true,
    });

    const fn = lambdaSpec2Function(stack, "Test", base, props, {
      name: "fn1",
      image: {
        dockerfileDir: path.join(__dirname, "../../resources/docker/hellosrv"),
        buildArgs: { FOO: "bar" },
      },
    });

    const functions = new Map<string, IFunction>([["fn1", fn]]);

    const defaultAuth = spec2Authorizer(stack, "DefaultAuth", base, functions, {
      name: "defaultAuth",
      lambda: "fn1",
    });

    const customAuth = spec2Authorizer(stack, "CustomAuth", base, functions, {
      name: "customAuth",
      lambda: "fn1",
      resultsCacheTtl: Duration.minutes(5),
      identitySources: ["method.request.header.Authorization"],
    });

    const api = new RestApi(stack, "TestApi");
    api.root.addResource("a").addMethod("GET", new MockIntegration(), {
      authorizer: defaultAuth,
      authorizationType: AuthorizationType.CUSTOM,
    });
    api.root.addResource("b").addMethod("GET", new MockIntegration(), {
      authorizer: customAuth,
      authorizationType: AuthorizationType.CUSTOM,
    });

    const template = Template.fromStack(stack);
    template.hasResourceProperties("AWS::Lambda::Function", {
      FunctionName: "abc-eunorth1-fn1",
    });
    template.hasResourceProperties("AWS::ApiGateway::Authorizer", {
      Name: "defaultAuth",
      AuthorizerResultTtlInSeconds: 0,
    });
    template.hasResourceProperties("AWS::ApiGateway::Authorizer", {
      Name: "customAuth",
      AuthorizerResultTtlInSeconds: 300,
      IdentitySource: "method.request.header.Authorization",
    });
  });

  test("createCustomFunction with default and custom props", () => {
    const app = new cdk.App();
    const stack = new cdk.Stack(app, "CustomFnStack", props);
    const base = new BaseConstructs(stack, "Base", {
      ...props,
      keyAlias: "alias/CommonKey",
      withVpc: true,
    });
    const dirCode = path.join(__dirname, "../../resources/docker/hellosrv");

    createCustomFunction(stack, "Default", base, props, {
      name: "defFn",
      dirCode,
    });

    createCustomFunction(stack, "Custom", base, props, {
      name: "custFn",
      dirCode,
      buildArgs: { ARG1: "val1" },
      description: "custom lambda",
      memorySize: 1024,
      ephemeralStorageSize: Size.gibibytes(4),
      timeout: Duration.seconds(60),
      envVars: { ENV_KEY: "env_val" },
    });

    const template = Template.fromStack(stack);
    template.hasResourceProperties("AWS::Lambda::Function", {
      FunctionName: "abc-eunorth1-lambda-deffn",
      MemorySize: 3008,
      Timeout: 900,
    });
    template.hasResourceProperties("AWS::Lambda::Function", {
      FunctionName: "abc-eunorth1-lambda-custfn",
      Description: "custom lambda",
      MemorySize: 1024,
      Timeout: 60,
    });
  });
});

