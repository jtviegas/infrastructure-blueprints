import { Template } from "aws-cdk-lib/assertions";
import * as cdk from "aws-cdk-lib";
import * as path from "path";
import { BaseConstructs, AppGwDistributedServiceProps, AppGwDistributedService, IBaseConstructs } from "../../../src";
const util = require("util")

describe("AppGwDistributedServiceStack", () => {
  test("synthesizes the way we expect", () => {
    const app = new cdk.App();
    const props: AppGwDistributedServiceProps = {
      organisation: "corp",
      department: "main",
      solution: "abc",
      env: { name: "dev", region: "eu-north-1", account: "123456" },
      docker: {
        imageUri: "strm/helloworld-http"
      }
    };

    const testStack = new cdk.Stack(app, "TestStack", props);
    const base = new BaseConstructs(testStack, "TestStack-baseconstructs", {...props, keyAlias: "alias/CommonKey", withVpc: true});
    const service = new AppGwDistributedService(testStack, "TestStack-service", props, base);
    const template = Template.fromStack(testStack);

    // console.log(util.inspect(template.toJSON(), {showHidden: false, depth: null, colors: true}))

    template.hasResourceProperties("AWS::ECS::Cluster", {
      ClusterName: 'abc-eunorth1-cluster',
    });

    template.hasResourceProperties("AWS::ECS::TaskDefinition", {
      ContainerDefinitions: [{Image: 'strm/helloworld-http'}],
      Family: 'AbcDevEunorth1'
    });

    template.hasResourceProperties("AWS::EC2::SecurityGroupIngress", {
      Description: "Load balancer to target",
      FromPort: 80,
      ToPort: 80
    });

    template.hasResourceProperties("AWS::ElasticLoadBalancingV2::Listener", {
      Port: 80,
      Protocol: 'HTTP'
    });

    template.hasResourceProperties("AWS::ECS::Service", {
      ServiceName: 'abc-eunorth1-fargate-srv',
      Cluster: { Ref: 'TestStackserviceTestStackserviceclusterD4914B63' },
      DeploymentController: { Type: 'ECS' },
      LoadBalancers: [{ContainerName: 'abc-eunorth1-image-srv',
        ContainerPort: 80}]
    });

    template.hasResourceProperties("AWS::ElasticLoadBalancingV2::TargetGroup", {
      Port: 80,
      Protocol: 'TCP',
      TargetType: 'alb'
    });

  });

  test("throws when logsBucket is undefined", () => {
    const app = new cdk.App();
    const props: AppGwDistributedServiceProps = {
      organisation: "corp",
      department: "main",
      solution: "abc",
      env: { name: "dev", region: "eu-north-1", account: "123456" },
      docker: { imageUri: "strm/helloworld-http" },
    };
    const testStack = new cdk.Stack(app, "NoLogsStack", props);
    const base = new BaseConstructs(testStack, "Base", { ...props, keyAlias: "alias/CommonKey", withVpc: true });
    const badBase: IBaseConstructs = {
      key: base.key,
      logGroup: base.logGroup,
      logsBucket: undefined as any,
      role: base.role,
      vpc: base.vpc,
    };

    expect(() => new AppGwDistributedService(testStack, "Service", props, badBase)).toThrow(
      "must provide bucket for logs in base construct"
    );
  });

  test("throws when neither docker imageUri nor dockerfileDir is provided", () => {
    const app = new cdk.App();
    const props: AppGwDistributedServiceProps = {
      organisation: "corp",
      department: "main",
      solution: "abc",
      env: { name: "dev", region: "eu-north-1", account: "123456" },
      docker: {},
    };
    const testStack = new cdk.Stack(app, "NoDockerStack", props);
    const base = new BaseConstructs(testStack, "Base", { ...props, keyAlias: "alias/CommonKey", withVpc: true });

    expect(() => new AppGwDistributedService(testStack, "Service", props, base)).toThrow(
      "must provide one of the docker arguments"
    );
  });

  test("synthesizes with dockerfileDir and custom capacity", () => {
    const app = new cdk.App();
    const props: AppGwDistributedServiceProps = {
      organisation: "corp",
      department: "main",
      solution: "abc",
      env: { name: "dev", region: "eu-north-1", account: "123456" },
      docker: {
        dockerfileDir: path.join(__dirname, "../../resources/docker/hellosrv"),
      },
      capacity: {
        cpuUnits: 1024,
        desiredCount: 2,
        ephemeralStorageGiB: 30,
        memoryLimitMiB: 2048,
        maxCountPercentageThreshold: 200,
        minCountPercentageThreshold: 50,
      },
    };
    const testStack = new cdk.Stack(app, "DockerStack", props);
    const base = new BaseConstructs(testStack, "Base", { ...props, keyAlias: "alias/CommonKey", withVpc: true });

    new AppGwDistributedService(testStack, "Service", props, base);
    const template = Template.fromStack(testStack);

    template.hasResourceProperties("AWS::ECS::Service", {
      DesiredCount: 2,
      DeploymentConfiguration: {
        MaximumPercent: 200,
        MinimumHealthyPercent: 50,
      },
    });
  });
});