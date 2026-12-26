import { Template } from "aws-cdk-lib/assertions";
import * as cdk from "aws-cdk-lib";
import { AuthorizationType, Period } from "aws-cdk-lib/aws-apigateway";
import { BaseConstructs, AppGwDistributedSpa, AppGwDistributedSpaProps, IBaseConstructs } from "../../../src";
const path = require("path")
const util = require("util")

const props = {
  logsBucketOn: true,
  organisation: "corp",
  department: "main",
  solution: "abc",
  env: { name: "dev", region: "eu-north-1", account: "123456", domain: {name: "jtviegas.com", private: false} },
  cloudfront_cidrs: ["10.0.0.0/24"],
  domain: "justit.site.com",
  lambdas: [{
    name: "hello",
    image: { dockerfileDir: path.join(__dirname, "../../resources/docker/hellosrv") },
  }],
  resources: [{methods: [{method: "GET", lambda: "hello"}]}],
  keyAlias: "alias/abc-eunorth1-key",
  withVpc: true
}

describe("AppGwDistributedSpaStack", () => {
  test("synthesizes the way we expect", () => {
    const app = new cdk.App();
    const testStack = new cdk.Stack(app, "TestStack", props);
    const base = new BaseConstructs(testStack, "baseconstructs", props)

    const service = new AppGwDistributedSpa(testStack, "service", base, props);
    const template = Template.fromStack(testStack);

    // console.log(util.inspect(template.toJSON(), {showHidden: false, depth: null, colors: true}))

    template.hasResourceProperties("AWS::S3::Bucket", {
      BucketName: 'abc-eunorth1-bucket-spa'
    });

    template.hasResourceProperties("AWS::ApiGateway::Resource", {
      PathPart: 'api',
    });

    template.hasResourceProperties("AWS::Lambda::Function", {
      FunctionName: 'abc-eunorth1-hello',
    });

    template.hasResourceProperties("AWS::EC2::SecurityGroup", {
      SecurityGroupEgress:[
        {CidrIp: '0.0.0.0/0',
          Description: 'Allow all outbound traffic by default'}
      ]
    });

    template.hasResourceProperties("AWS::ApiGateway::RestApi", {
      Name: 'AbcDevEunorth1-api',
    });

    template.hasResourceProperties("AWS::CloudFront::Distribution", {
      DistributionConfig: {
        DefaultRootObject: 'index.html',
        HttpVersion: 'http2',
      }
    });

    template.hasResourceProperties("AWS::Route53::RecordSet", {
      Type: 'A'
    });

  });

  test("throws when logsBucket is undefined", () => {
    const app = new cdk.App();
    const testStack = new cdk.Stack(app, "NoLogsStack", props);
    const base = new BaseConstructs(testStack, "baseconstructs", props);
    const badBase: IBaseConstructs = {
      key: base.key,
      logGroup: base.logGroup,
      logsBucket: undefined as any,
      role: base.role,
      vpc: base.vpc,
    };

    expect(() => new AppGwDistributedSpa(testStack, "service", badBase, props)).toThrow(
      "base constructs must provide logs bucket"
    );
  });

  test("synthesizes without domain and with authorizers, named resources, and custom usagePlan", () => {
    const app = new cdk.App();
    const customProps: AppGwDistributedSpaProps = {
      organisation: "corp",
      department: "main",
      solution: "abc",
      env: { name: "dev", region: "eu-north-1", account: "123456" },
      cloudfront_cidrs: ["[IP_ADDRESS]/24"],
      lambdas: [{
        name: "hello",
        image: { dockerfileDir: path.join(__dirname, "../../resources/docker/hellosrv") },
      }],
      authorizers: [{
        name: "myAuth",
        lambda: "hello",
      }],
      resources: [{
        name: "items",
        methods: [{
          method: "POST",
          lambda: "hello",
          keyRequired: true,
          authorizer: "myAuth",
          authorizationType: AuthorizationType.CUSTOM,
          authorizationScopes: ["read"],
        }],
      }],
      usagePlan: {
        quota: { limit: 5000, period: Period.MONTH },
        throttle: { rateLimit: 50, burstLimit: 10 },
      },
    };

    const testStack = new cdk.Stack(app, "CustomSpaStack", customProps);
    const base = new BaseConstructs(testStack, "baseconstructs", {
      ...customProps,
      keyAlias: "alias/abc-eunorth1-key",
      withVpc: true,
    });

    new AppGwDistributedSpa(testStack, "service", base, customProps);
    const template = Template.fromStack(testStack);

    template.hasResourceProperties("AWS::ApiGateway::Authorizer", {
      Name: "myAuth",
    });
    template.hasResourceProperties("AWS::ApiGateway::Resource", {
      PathPart: "items",
    });
    template.hasResourceProperties("AWS::ApiGateway::Method", {
      HttpMethod: "POST",
      AuthorizationType: "CUSTOM",
      ApiKeyRequired: true,
    });
    template.hasResourceProperties("AWS::ApiGateway::UsagePlan", {
      Quota: { Limit: 5000, Period: "MONTH" },
      Throttle: { BurstLimit: 10, RateLimit: 50 },
    });
    template.resourceCountIs("AWS::Route53::RecordSet", 0);
  });
});